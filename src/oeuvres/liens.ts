import { Artwork, SourceOeuvre } from '../types/artwork';

// Les liens entre une œuvre et le reste du carnet : son artiste, son musée, ses œuvres et ses contenus liés, ses textes.

/** Minuscules, sans accents ni ponctuation : sert à comparer des noms écrits un peu différemment. */
export function normaliserNom(s?: string | null): string {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Lit un champ d'un objet dont on ne connaît pas le type précis (fiches artiste et musée, contenus de la Veille). */
export function champ<T>(objet: unknown, nom: string): T | undefined {
  if (objet === null || typeof objet !== 'object') return undefined;
  return (objet as Record<string, unknown>)[nom] as T | undefined;
}

/** La première fiche dont un des noms correspond à `nom` (sans tenir compte des accents ni des majuscules). */
export function trouverFiche<T>(fiches: readonly T[], nom: string | undefined | null, noms: (fiche: T) => ReadonlyArray<string | undefined | null>): T | undefined {
  const cible = normaliserNom(nom);
  if (!cible) return undefined;
  return fiches.find((f) => noms(f).some((n) => normaliserNom(n) === cible));
}

const MOTS_VIDES = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'd', 'l', 'of', 'the', 'and', 'et', 'van', 'von', 'der', 'den', 'da', 'di', 'del', 'della', 'dos', 'das', 'el', 'al', 'y']);

/** Les initiales d'un nom, pour un cercle sans photo : « Paul-Élie Ranson » donne PR, « Musée d'Orsay » donne MO. */
export function initiales(nom?: string | null): string {
  const mots = String(nom ?? '').split(/[\s'’]+/).filter(Boolean);
  const utiles = mots.filter((m) => !MOTS_VIDES.has(normaliserNom(m)));
  const liste = utiles.length ? utiles : mots;
  if (!liste.length) return '?';
  const premiere = (m: string) => (Array.from(m).find((c) => /\p{L}/u.test(c)) ?? '?').toLocaleUpperCase('fr');
  return liste.length === 1 ? premiere(liste[0]) : premiere(liste[0]) + premiere(liste[liste.length - 1]);
}

/** Une adresse de miniature pour une image de Wikimedia Commons ; les autres adresses restent telles quelles. */
export function miniature(url?: string | null, largeur = 160): string | undefined {
  if (!url) return undefined;
  return /\/Special:FilePath\//i.test(url) && !url.includes('?') ? `${url}?width=${largeur}` : url;
}

// ───────────────────────────── Œuvres liées ─────────────────────────────

export function anneeDe(annee?: string | null): number | null {
  const m = /\d{3,4}/.exec(String(annee ?? ''));
  return m ? Number(m[0]) : null;
}

export interface OeuvresLiees {
  memeArtiste: Artwork[];
  memeMouvement: Artwork[];
  memeTheme: Artwork[];
}

/**
 * Les œuvres à proposer à partir d'une œuvre, en trois groupes :
 *  - du même artiste ;
 *  - du même mouvement (d'autres artistes) ;
 *  - de mêmes thèmes (d'autres artistes) : celles qui partagent au moins un thème, les plus semblables d'abord.
 * Dans chaque groupe, les plus proches dans le temps passent en premier (pour les thèmes, après le nombre de thèmes en commun).
 */
export function oeuvresLiees(artwork: Artwork, toutes: readonly Artwork[], max = 12): OeuvresLiees {
  const annee = anneeDe(artwork.annee);
  const ecart = (a: Artwork) => {
    const x = anneeDe(a.annee);
    return annee === null || x === null ? Infinity : Math.abs(x - annee);
  };
  const trier = (liste: Artwork[]) => [...liste].sort((a, b) => ecart(a) - ecart(b) || a.id.localeCompare(b.id));
  const artiste = normaliserNom(artwork.artiste);
  const memeArtiste = trier(toutes.filter((a) => a.id !== artwork.id && artiste !== '' && normaliserNom(a.artiste) === artiste)).slice(0, max);
  const mouvement = normaliserNom(artwork.mouvement);
  const memeMouvement =
    mouvement && mouvement !== 'non determine'
      ? trier(toutes.filter((a) => a.id !== artwork.id && normaliserNom(a.artiste) !== artiste && normaliserNom(a.mouvement) === mouvement)).slice(0, max)
      : [];
  const themes = new Set((artwork.themes ?? []).map(normaliserNom).filter(Boolean));
  const enCommun = (a: Artwork) => (a.themes ?? []).reduce((n, t) => n + (themes.has(normaliserNom(t)) ? 1 : 0), 0);
  const memeTheme =
    themes.size > 0
      ? toutes
          .filter((a) => a.id !== artwork.id && normaliserNom(a.artiste) !== artiste && enCommun(a) > 0)
          .map((a) => ({ a, n: enCommun(a) }))
          .sort((x, y) => y.n - x.n || ecart(x.a) - ecart(y.a) || x.a.id.localeCompare(y.a.id))
          .slice(0, max)
          .map((x) => x.a)
      : [];
  return { memeArtiste, memeMouvement, memeTheme };
}

export interface ContenusLies<T> {
  directs: T[];
  artiste: T[];
  mouvement: T[];
}

/**
 * Les contenus de la Veille à proposer pour une œuvre : ceux qui la citent (champ oeuvresLiees), puis ceux qui parlent de son
 * artiste, puis ceux qui parlent de son mouvement. Un contenu n'apparaît que dans le premier groupe qui le retient.
 */
export function contenusLies<T extends { id: string }>(artwork: Artwork, contenus: readonly T[], max = 5): ContenusLies<T> {
  const liste = (c: T, nom: string) => champ<string[]>(c, nom) ?? [];
  const directs = contenus.filter((c) => liste(c, 'oeuvresLiees').includes(artwork.id)).slice(0, max);
  const pris = new Set(directs.map((c) => c.id));
  const artiste = normaliserNom(artwork.artiste);
  const parArtiste = contenus.filter((c) => !pris.has(c.id) && artiste !== '' && liste(c, 'artistes').some((n) => normaliserNom(n) === artiste)).slice(0, max);
  parArtiste.forEach((c) => pris.add(c.id));
  const mouvement = normaliserNom(artwork.mouvement);
  const parMouvement =
    mouvement && mouvement !== 'non determine'
      ? contenus.filter((c) => !pris.has(c.id) && liste(c, 'mouvements').some((n) => normaliserNom(n) === mouvement)).slice(0, max)
      : [];
  return { directs, artiste: parArtiste, mouvement: parMouvement };
}

// ───────────────────────────── Textes de « À propos » ─────────────────────────────

/** Les paragraphes d'un texte : séparés par une ligne vide (ou un simple retour à la ligne), sans paragraphe vide. */
export function paragraphes(texte?: string | null): string[] {
  return String(texte ?? '').split(/\n+/).map((p) => p.trim()).filter(Boolean);
}

/** Les sources utilisables : un titre non vide, et une adresse seulement si c'est une vraie adresse web. */
export function sourcesValides(sources?: readonly SourceOeuvre[] | null): SourceOeuvre[] {
  if (!Array.isArray(sources)) return [];
  const sortie: SourceOeuvre[] = [];
  for (const s of sources) {
    const titre = typeof s?.titre === 'string' ? s.titre.trim() : '';
    if (!titre) continue;
    const url = typeof s.url === 'string' && /^https?:\/\/\S+$/i.test(s.url.trim()) ? s.url.trim() : undefined;
    sortie.push(url ? { titre, url } : { titre });
  }
  return sortie;
}

export type CleSection = 'description' | 'contexte' | 'anecdote' | 'pourquoi' | 'sources';

export interface SectionAPropos {
  cle: CleSection;
  titre: string;
  paragraphes: string[];
  sources: SourceOeuvre[];
}

/** Les cinq barres du volet « À propos », toujours dans l'ordre : une barre sans contenu a des listes vides. */
export function sectionsAPropos(a: Pick<Artwork, 'description' | 'contexteCreation' | 'anecdote' | 'pourquoiCaCompte' | 'sources'>): SectionAPropos[] {
  const textes: Array<[CleSection, string, string | undefined]> = [
    ['description', 'Description', a.description],
    ['contexte', 'Contexte', a.contexteCreation],
    ['anecdote', 'Le saviez-vous ?', a.anecdote],
    ['pourquoi', 'Pourquoi ça compte', a.pourquoiCaCompte],
  ];
    const sections: SectionAPropos[] = textes.map(([cle, titre, texte]) => ({ cle, titre, paragraphes: paragraphes(texte), sources: [] as SourceOeuvre[] }));
  sections.push({ cle: 'sources', titre: 'Sources', paragraphes: [], sources: sourcesValides(a.sources) });
  return sections;
}
