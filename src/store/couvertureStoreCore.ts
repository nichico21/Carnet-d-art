import { Couverture, nettoyerCouverture } from '../profil/couverture';
import { StockageSimple } from './profilStoreCore';

export const CLE_COUVERTURE = '@carnet-d-art/profil-couverture-v1';

export interface EtatCouverture {
  /** Absente : le bandeau garde l'image par défaut (l'œuvre ajoutée le plus récemment). */
  couverture: Couverture | null;
  /** Faux jusqu'à la fin de la lecture du stockage. */
  pret: boolean;
}

export interface FichiersCouverture {
  /** Efface un fichier du dossier de documents (chemin relatif). */
  supprimer(fichier: string): Promise<void>;
}

/** Le stockage de l'image de couverture ; ni React ni téléphone : on lui donne le stockage et la gestion des fichiers. */
export function creerStoreCouverture(stockage: StockageSimple, fichiers: FichiersCouverture) {
  let etat: EtatCouverture = { couverture: null, pret: false };
  const ecouteurs = new Set<() => void>();
  let lecture: Promise<void> | null = null;

  const changer = (suivant: EtatCouverture) => {
    etat = suivant;
    ecouteurs.forEach((f) => f());
  };

  function charger(): Promise<void> {
    if (!lecture) {
      lecture = (async () => {
        let couverture: Couverture | null = null;
        try {
          const brut = await stockage.getItem(CLE_COUVERTURE);
          couverture = brut ? nettoyerCouverture(JSON.parse(brut)) : null;
        } catch {
          couverture = null;
        }
        changer({ couverture, pret: true });
      })();
    }
    return lecture;
  }

  /** Efface l'ancienne photo importée si elle n'est plus utilisée (une photo qui ne s'efface pas reste sur le téléphone, sans conséquence). */
  async function nettoyerAncienne(avant: Couverture | null, apres: Couverture | null) {
    if (avant?.type !== 'photo') return;
    if (apres?.type === 'photo' && apres.fichier === avant.fichier) return;
    try {
      await fichiers.supprimer(avant.fichier);
    } catch {
      // sans conséquence pour l'affichage
    }
  }

  async function enregistrer(suivante: Couverture | null): Promise<void> {
    const avant = etat.couverture;
    changer({ couverture: suivante, pret: true });
    try {
      if (suivante) await stockage.setItem(CLE_COUVERTURE, JSON.stringify(suivante));
      else await stockage.removeItem(CLE_COUVERTURE);
    } catch {
      // le téléphone n'a pas pu écrire : le choix reste en mémoire pour cette session
    }
    await nettoyerAncienne(avant, suivante);
  }

  return {
    lire: (): EtatCouverture => etat,
    abonner(ecouteur: () => void): () => void {
      ecouteurs.add(ecouteur);
      void charger();
      return () => {
        ecouteurs.delete(ecouteur);
      };
    },
    charger,

    /** Choisit cette image, avec son cadrage (ce qui ne serait pas valide est refusé : retourne false). */
    async definir(couverture: Couverture): Promise<boolean> {
      await charger(); // on n'écrase jamais ce qui est déjà enregistré
      const propre = nettoyerCouverture(couverture);
      if (!propre) return false;
      await enregistrer(propre);
      return true;
    },

    /** Revient à l'image par défaut. */
    async retirer(): Promise<void> {
      await charger();
      if (etat.couverture) await enregistrer(null);
    },
  };
}
