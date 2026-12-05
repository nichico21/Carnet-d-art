import { StockageSimple } from './profilStoreCore';

// Les contributions personnelles à une œuvre : un commentaire et les « vu en vrai ». Comme pour le profil, ce module ne dépend
// ni de React ni du téléphone : on lui donne le stockage à utiliser (AsyncStorage dans l'application, un faux dans les tests).

export const CLE_CONTRIBUTIONS = '@carnet-d-art/contributions-v1';
export const LONGUEUR_MAX_COMMENTAIRE = 2000;

export interface Visite {
  id: string;
  /** Date de la visite, au format AAAA-MM-JJ. */
  date: string;
  musee: string;
  /** La visite d'exposition qui a créé cette ligne, le cas échéant. */
  visiteId?: string;
}

export interface Contribution {
  commentaire: string;
  visites: Visite[];
}

export const CONTRIBUTION_VIDE: Contribution = { commentaire: '', visites: [] };

export type Contributions = Record<string, Contribution>;

export interface EtatContributions {
  contributions: Contributions;
  /** Faux jusqu'à la fin de la lecture du stockage. */
  pret: boolean;
}

// ───────────────────────────── Dates ─────────────────────────────

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const deuxChiffres = (n: number) => String(n).padStart(2, '0');

/** Ce qui est tapé dans le champ de date : on ne garde que les chiffres (8 au plus) et on ajoute les « / » toute seule. */
export function masquerDate(texte: string): string {
  const c = texte.replace(/\D/g, '').slice(0, 8);
  if (c.length <= 2) return c;
  if (c.length <= 4) return `${c.slice(0, 2)}/${c.slice(2)}`;
  return `${c.slice(0, 2)}/${c.slice(2, 4)}/${c.slice(4)}`;
}

/** Le jour d'aujourd'hui, au format JJ/MM/AAAA : la valeur de départ du champ. */
export function dateDuJour(maintenant: Date = new Date()): string {
  return `${deuxChiffres(maintenant.getDate())}/${deuxChiffres(maintenant.getMonth() + 1)}/${maintenant.getFullYear()}`;
}

/** « 12/03/2026 » donne « 2026-03-12 » ; null si la date n'existe pas, est avant 1900 ou est dans le futur. */
export function analyserDate(saisie: string, maintenant: Date = new Date()): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(saisie.trim());
  if (!m) return null;
  const [jour, mois, annee] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(annee, mois - 1, jour);
  if (d.getFullYear() !== annee || d.getMonth() !== mois - 1 || d.getDate() !== jour) return null;
  if (annee < 1900) return null;
  const finDeJournee = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate(), 23, 59, 59);
  if (d.getTime() > finDeJournee.getTime()) return null;
  return `${annee}-${deuxChiffres(mois)}-${deuxChiffres(jour)}`;
}

/** « 2026-03-12 » donne « 12 mars 2026 ». */
export function formaterDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const mois = MOIS[Number(m[2]) - 1];
  return mois ? `${Number(m[3])} ${mois} ${m[1]}` : iso;
}

const dateValide = (iso: unknown): iso is string => typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso) && formaterDate(iso) !== iso;

/** Les visites de la plus récente à la plus ancienne. */
export function trierVisites(visites: readonly Visite[]): Visite[] {
  return [...visites].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.id.localeCompare(b.id)));
}

// ───────────────────────────── Lecture du stockage ─────────────────────────────

/** Ce qui est lu sur le téléphone, nettoyé : tout ce qui n'a pas la bonne forme est écarté, jamais de plantage. */
export function nettoyerContributions(brut: unknown): Contributions {
  const sortie: Contributions = {};
  if (brut === null || typeof brut !== 'object' || Array.isArray(brut)) return sortie;
  for (const [id, valeur] of Object.entries(brut as Record<string, unknown>)) {
    if (valeur === null || typeof valeur !== 'object') continue;
    const v = valeur as Record<string, unknown>;
    const commentaire = typeof v.commentaire === 'string' && v.commentaire.trim() ? v.commentaire.slice(0, LONGUEUR_MAX_COMMENTAIRE) : '';
    const visites: Visite[] = Array.isArray(v.visites)
      ? v.visites.flatMap((x): Visite[] => {
          const o = x as Record<string, unknown> | null;
          return o && typeof o.id === 'string' && o.id && dateValide(o.date) && typeof o.musee === 'string' ? [{ id: o.id, date: o.date, musee: o.musee, ...(typeof o.visiteId === 'string' && o.visiteId ? { visiteId: o.visiteId } : {}) }] : [];
        })
      : [];
    if (commentaire || visites.length) sortie[id] = { commentaire, visites: trierVisites(visites) };
  }
  return sortie;
}

// ───────────────────────────── Le magasin ─────────────────────────────

const idAleatoire = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function creerStoreContributions(stockage: StockageSimple, genererId: () => string = idAleatoire) {
  let etat: EtatContributions = { contributions: {}, pret: false };
  const ecouteurs = new Set<() => void>();
  let lecture: Promise<void> | null = null;

  const changer = (suivant: EtatContributions) => {
    etat = suivant;
    ecouteurs.forEach((f) => f());
  };

  function charger(): Promise<void> {
    if (!lecture) {
      lecture = (async () => {
        let contributions: Contributions = {};
        try {
          const brut = await stockage.getItem(CLE_CONTRIBUTIONS);
          contributions = brut ? nettoyerContributions(JSON.parse(brut)) : {};
        } catch {
          contributions = {};
        }
        changer({ contributions, pret: true });
      })();
    }
    return lecture;
  }

  async function enregistrer(contributions: Contributions): Promise<void> {
    changer({ contributions, pret: true });
    try {
      await stockage.setItem(CLE_CONTRIBUTIONS, JSON.stringify(contributions));
    } catch {
      // le téléphone n'a pas pu écrire : la valeur reste en mémoire pour cette session
    }
  }

  async function modifier(idOeuvre: string, f: (c: Contribution) => Contribution): Promise<void> {
    await charger(); // on n'écrase jamais ce qui est déjà enregistré
    const suivante = f(etat.contributions[idOeuvre] ?? CONTRIBUTION_VIDE);
    const toutes = { ...etat.contributions };
    if (!suivante.commentaire && suivante.visites.length === 0) delete toutes[idOeuvre];
    else toutes[idOeuvre] = suivante;
    await enregistrer(toutes);
  }

  return {
    lire: (): EtatContributions => etat,
    abonner(ecouteur: () => void): () => void {
      ecouteurs.add(ecouteur);
      void charger();
      return () => {
        ecouteurs.delete(ecouteur);
      };
    },
    charger,
    definirCommentaire: (idOeuvre: string, texte: string) =>
      modifier(idOeuvre, (c) => ({ ...c, commentaire: texte.trim() ? texte.slice(0, LONGUEUR_MAX_COMMENTAIRE) : '' })),
    ajouterVisite: (idOeuvre: string, visite: { date: string; musee: string; visiteId?: string }) =>
      modifier(idOeuvre, (c) =>
        // une visite d'exposition n'ajoute qu'une seule ligne par œuvre, même si on la coche plusieurs fois
        visite.visiteId && c.visites.some((v) => v.visiteId === visite.visiteId)
          ? c
          : { ...c, visites: trierVisites([...c.visites, { id: genererId(), date: visite.date, musee: visite.musee.trim(), ...(visite.visiteId ? { visiteId: visite.visiteId } : {}) }]) },
      ),
    supprimerVisite: (idOeuvre: string, idVisite: string) =>
      modifier(idOeuvre, (c) => ({ ...c, visites: c.visites.filter((v) => v.id !== idVisite) })),
    retirerVisiteLiee: (idOeuvre: string, visiteId: string) =>
      modifier(idOeuvre, (c) => ({ ...c, visites: c.visites.filter((v) => v.visiteId !== visiteId) })),
    /** Retire, pour toutes les œuvres, les lignes créées par une visite d'exposition (quand on supprime cette visite). */
    async retirerVisitesLiees(visiteId: string): Promise<void> {
      await charger();
      const toutes: Contributions = {};
      for (const [id, c] of Object.entries(etat.contributions)) {
        const visites = c.visites.filter((v) => v.visiteId !== visiteId);
        if (c.commentaire || visites.length) toutes[id] = { ...c, visites };
      }
      await enregistrer(toutes);
    },
  };
}
