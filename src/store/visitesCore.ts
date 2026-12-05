import { StockageSimple } from './profilStoreCore';
import {
  CiblePhoto,
  PhotoVisite,
  Visite,
  avecAvisCommentaire,
  avecAvisNote,
  avecEcriteau,
  nouvelleVisiteLibre,
  avecLibre,
  avecNote,
  avecOeuvre,
  avecOeuvres,
  avecPhoto,
  avecVu,
  entreeDe,
  nettoyerVisites,
  nouvelleVisite,
  sansLibre,
  sansPhoto,
  terminee,
  toutesLesPhotos,
  trierVisites,
  visiteEnCours,
} from '../visites/visites';

// Le stockage des visites d'exposition. Comme pour le profil et les contributions, ce module ne dépend ni de React ni du téléphone :
// on lui donne le stockage, la gestion des fichiers de photos et le lien avec les « Vu en vrai » des œuvres.

export const CLE_VISITES = '@carnet-d-art/visites-v1';

export interface GestionPhotos {
  /** Copie la photo choisie dans l'espace de l'application ; retourne son chemin relatif. */
  copier(uriSource: string, idVisite: string, idPhoto: string): Promise<string>;
  supprimer(fichier: string): Promise<void>;
  supprimerVisite(idVisite: string): Promise<void>;
}

/** Ce que la visite écrit dans les « Vu en vrai » des œuvres. */
export interface LienContributions {
  marquerVu(idOeuvre: string, visite: { date: string; musee: string; visiteId: string }): Promise<void>;
  retirerVu(idOeuvre: string, visiteId: string): Promise<void>;
  retirerVisite(visiteId: string): Promise<void>;
}

export interface ExpositionResume {
  id: string;
  titre: string;
  lieu: string;
  ville?: string;
  imageUrl?: string;
}

export interface EtatVisites {
  visites: Visite[];
  pret: boolean;
}

const idAleatoire = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export function creerStoreVisites(stockage: StockageSimple, photos: GestionPhotos, lien: LienContributions, genererId: () => string = idAleatoire, maintenant: () => Date = () => new Date()) {
  let etat: EtatVisites = { visites: [], pret: false };
  const ecouteurs = new Set<() => void>();
  let lecture: Promise<void> | null = null;

  const changer = (suivant: EtatVisites) => {
    etat = suivant;
    ecouteurs.forEach((f) => f());
  };

  function charger(): Promise<void> {
    if (!lecture) {
      lecture = (async () => {
        let visites: Visite[] = [];
        try {
          const brut = await stockage.getItem(CLE_VISITES);
          visites = brut ? nettoyerVisites(JSON.parse(brut)) : [];
        } catch {
          visites = [];
        }
        changer({ visites, pret: true });
      })();
    }
    return lecture;
  }

  async function enregistrer(visites: Visite[]): Promise<void> {
    changer({ visites, pret: true });
    try {
      await stockage.setItem(CLE_VISITES, JSON.stringify(visites));
    } catch {
      // le téléphone n'a pas pu écrire : les visites restent en mémoire pour cette session
    }
  }

  const trouver = (id: string) => etat.visites.find((v) => v.id === id);
  const remplacer = (visite: Visite) => enregistrer(trierVisites(etat.visites.map((v) => (v.id === visite.id ? visite : v))));

  /** Applique une modification à une visite (sans effet si elle n'existe plus ou si rien ne change). */
  async function modifier(idVisite: string, f: (v: Visite) => Visite): Promise<Visite | undefined> {
    await charger(); // on n'écrase jamais ce qui est déjà enregistré
    const avant = trouver(idVisite);
    if (!avant) return undefined;
    const apres = f(avant);
    if (apres !== avant) await remplacer(apres);
    return apres;
  }

  async function effacer(fichier: string): Promise<void> {
    try {
      await photos.supprimer(fichier);
    } catch {
      // une photo qui ne s'efface pas reste sur le téléphone : sans conséquence pour l'affichage
    }
  }

  async function ecrireVu(visite: Visite, idOeuvre: string, vu: boolean): Promise<void> {
    try {
      if (vu) await lien.marquerVu(idOeuvre, { date: visite.date, musee: visite.lieu, visiteId: visite.id });
      else await lien.retirerVu(idOeuvre, visite.id);
    } catch {
      // le « Vu en vrai » de l'œuvre est un confort : la visite, elle, est bien enregistrée
    }
  }

  return {
    lire: (): EtatVisites => etat,
    abonner(ecouteur: () => void): () => void {
      ecouteurs.add(ecouteur);
      void charger();
      return () => {
        ecouteurs.delete(ecouteur);
      };
    },
    charger,

    /**
     * Commence la visite d'une exposition, ou reprend celle qui est en cours (en y ajoutant les œuvres reliées depuis ; la date choisie ne sert alors pas).
     * Sans date, la visite a lieu aujourd'hui.
     */
    async demarrer(exposition: ExpositionResume, oeuvresIds: readonly string[], date?: string): Promise<Visite> {
      await charger();
      const existante = visiteEnCours(etat.visites, exposition.id);
      if (existante) {
        const completee = avecOeuvres(existante, oeuvresIds);
        if (completee !== existante) await remplacer(completee);
        return completee;
      }
      const visite = nouvelleVisite({
        id: genererId(),
        expositionId: exposition.id,
        titre: exposition.titre,
        lieu: [exposition.lieu, exposition.ville].filter(Boolean).join(', '),
        imageUrl: exposition.imageUrl,
        oeuvresIds,
        date,
        maintenant: maintenant(),
      });
      await enregistrer(trierVisites([...etat.visites, visite]));
      return visite;
    },

    /** Commence une visite hors exposition, avec son lieu et son image si on les connaît : on en crée une nouvelle à chaque fois. */
    async demarrerLibre(params: { lieu?: string; imageUrl?: string; date?: string } = {}): Promise<Visite> {
      await charger();
      const visite = nouvelleVisiteLibre({ id: genererId(), lieu: params.lieu, imageUrl: params.imageUrl, date: params.date, maintenant: maintenant() });
      await enregistrer(trierVisites([...etat.visites, visite]));
      return visite;
    },

    /** Coche ou décoche « vu » ; le « Vu en vrai » de l'œuvre n'est touché que si l'état change vraiment. */
    async basculerVu(idVisite: string, idOeuvre: string, vu: boolean): Promise<void> {
      await charger();
      const avant = trouver(idVisite);
      if (!avant) return;
      const apres = avecVu(avant, idOeuvre, vu);
      if (apres === avant) return;
      await remplacer(apres);
      await ecrireVu(apres, idOeuvre, vu);
    },

    /** Copie la photo dans l'espace de l'application puis l'ajoute. Si la copie échoue, l'erreur remonte et rien n'est enregistré. */
    async ajouterPhoto(idVisite: string, cible: CiblePhoto, uriSource: string, meta: { largeur?: number; hauteur?: number } = {}): Promise<PhotoVisite> {
      await charger();
      if (!trouver(idVisite)) throw new Error('Visite introuvable');
      const id = genererId();
      const fichier = await photos.copier(uriSource, idVisite, id);
      const photo: PhotoVisite = { id, fichier, prisLe: maintenant().toISOString(), ...(meta.largeur ? { largeur: meta.largeur } : {}), ...(meta.hauteur ? { hauteur: meta.hauteur } : {}) };
      const avant = trouver(idVisite);
      if (!avant) {
        await photos.supprimer(fichier); // la visite a été supprimée pendant la copie
        throw new Error('Visite introuvable');
      }
      const dejaVue = cible.type === 'oeuvre' ? entreeDe(avant, cible.id).vu : true;
      const apres = avecPhoto(avant, cible, photo);
      await remplacer(apres);
      if (cible.type === 'oeuvre' && !dejaVue) await ecrireVu(apres, cible.id, true);
      return photo;
    },

    async supprimerPhoto(idVisite: string, idPhoto: string): Promise<void> {
      await charger();
      const avant = trouver(idVisite);
      const photo = avant ? toutesLesPhotos(avant).find((p) => p.id === idPhoto) : undefined;
      if (!avant || !photo) return;
      await remplacer(sansPhoto(avant, idPhoto));
      await effacer(photo.fichier);
    },

    /** Écrit l'écriteau d'une photo (un texte vide l'efface). */
    async definirEcriteau(idVisite: string, idPhoto: string, texte: string): Promise<void> {
      await modifier(idVisite, (v) => avecEcriteau(v, idPhoto, texte));
    },

    async ajouterOeuvre(idVisite: string, idOeuvre: string): Promise<void> {
      await modifier(idVisite, (v) => avecOeuvre(v, idOeuvre));
    },

    /** Ajoute une œuvre absente du catalogue ; retourne son identifiant, ou null si le titre est vide. */
    async ajouterLibre(idVisite: string, libre: { titre: string; artiste: string }): Promise<string | null> {
      if (!libre.titre.trim()) return null;
      const id = genererId();
      const apres = await modifier(idVisite, (v) => avecLibre(v, { id, ...libre }));
      return apres ? id : null;
    },

    /** Retire une œuvre ajoutée hors catalogue, avec ses photos. */
    async retirerLibre(idVisite: string, idLibre: string): Promise<void> {
      await charger();
      const avant = trouver(idVisite);
      const libre = avant?.libres.find((l) => l.id === idLibre);
      if (!avant || !libre) return;
      await remplacer(sansLibre(avant, idLibre));
      for (const p of libre.photos) await effacer(p.fichier);
    },

    /** Supprime la visite, ses photos, et les « Vu en vrai » qu'elle avait créés. */
    async supprimerVisite(idVisite: string): Promise<void> {
      await charger();
      if (!trouver(idVisite)) return;
      await enregistrer(etat.visites.filter((v) => v.id !== idVisite));
      try {
        await photos.supprimerVisite(idVisite);
      } catch {
        // le dossier de photos sera simplement orphelin : sans conséquence pour l'affichage
      }
      try {
        await lien.retirerVisite(idVisite);
      } catch {
        // idem pour les « Vu en vrai »
      }
    },

    async definirNote(idVisite: string, note: string): Promise<void> {
      await modifier(idVisite, (v) => avecNote(v, note));
    },

    async definirAvisNote(idVisite: string, note: number): Promise<void> {
      await modifier(idVisite, (v) => avecAvisNote(v, note));
    },

    async definirAvisCommentaire(idVisite: string, texte: string): Promise<void> {
      await modifier(idVisite, (v) => avecAvisCommentaire(v, texte));
    },

    async terminer(idVisite: string): Promise<void> {
      await modifier(idVisite, (v) => terminee(v, true));
    },

    async rouvrir(idVisite: string): Promise<void> {
      await modifier(idVisite, (v) => terminee(v, false));
    },
  };
}
