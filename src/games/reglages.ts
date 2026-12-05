import { Artwork } from '../types/artwork';
import { genererQuestionsQuiAPeint, oeuvresJouables, QuestionQuiAPeint } from './questions';

// Les réglages du jeu « Qui a peint ? » : des indices sur les artistes proposés, et une restriction des œuvres
// (par mouvement, par époque, par musée). Ils ne changent pas les points gagnés.

export interface ReglagesQuiAPeint {
  /** Affiche, à côté de chaque artiste proposé, ses dates. */
  indices: boolean;
  /** Listes vides : aucune restriction. Dans une même liste, il suffit d'en remplir une ; entre listes, il faut remplir toutes celles qui sont renseignées. */
  mouvements: string[];
  epoques: string[];
  musees: string[];
}

export const REGLAGES_DEFAUT: Readonly<ReglagesQuiAPeint> = { indices: false, mouvements: [], epoques: [], musees: [] };

/** En dessous, on ne lance pas de partie : pas assez d'œuvres ou d'artistes différents pour fabriquer des questions. */
export const MIN_OEUVRES = 5;
export const MIN_ARTISTES = 4;

export type Facette = 'mouvements' | 'epoques' | 'musees';

function listeDeTextes(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const vus = new Set<string>();
  for (const x of v) if (typeof x === 'string' && x.trim()) vus.add(x.trim());
  return [...vus].slice(0, 200);
}

/** Rend des réglages propres à partir de n'importe quoi (stockage ancien, abîmé, incomplet). */
export function normaliserReglages(brut: unknown): ReglagesQuiAPeint {
  if (typeof brut !== 'object' || brut === null) return { ...REGLAGES_DEFAUT, mouvements: [], epoques: [], musees: [] };
  const o = brut as Record<string, unknown>;
  return { indices: o.indices === true, mouvements: listeDeTextes(o.mouvements), epoques: listeDeTextes(o.epoques), musees: listeDeTextes(o.musees) };
}

const ROMAINS: [number, string][] = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
function romain(n: number): string {
  let reste = n;
  let s = '';
  for (const [v, r] of ROMAINS) while (reste >= v) { s += r; reste -= v; }
  return s;
}

/** Première année (de 1 à 2100) lue dans un texte comme « 1872 », « vers 1650 », « 1503-1519 » ; null si rien d'exploitable (ou « av. J.-C. »). */
export function anneeDe(texte: string | undefined | null): number | null {
  if (!texte) return null;
  if (/av\.|avant|\bbc\b/i.test(texte)) return null;
  const m = /\d{3,4}/.exec(texte);
  if (!m) return null;
  const y = Number(m[0]);
  return y >= 1 && y <= 2100 ? y : null;
}

const PREMIER_SIECLE = 14;

/** Le siècle d'une œuvre en toutes lettres (« XIXe siècle ») ; tout ce qui précède le XIVe est regroupé. Null si la date est inconnue. */
export function epoqueDe(annee: string | undefined | null): string | null {
  const y = anneeDe(annee);
  if (y === null) return null;
  const s = Math.ceil(y / 100);
  return s < PREMIER_SIECLE ? `Avant le ${romain(PREMIER_SIECLE)}e siècle` : `${romain(s)}e siècle`;
}

/** Position d'une époque dans le temps (pour les ranger de la plus ancienne à la plus récente). */
function rangEpoque(label: string): number {
  return /^Avant/.test(label) ? PREMIER_SIECLE - 1 : nombreRomain(label.split('e ')[0]);
}
function nombreRomain(r: string): number {
  for (let n = 1; n <= 30; n++) if (romain(n) === r) return n;
  return 99;
}

const cle = (s: string | undefined | null) => (s ?? '').trim();

function correspond(a: Artwork, r: ReglagesQuiAPeint, f: Facette): boolean {
  const liste = r[f];
  if (liste.length === 0) return true;
  const valeur = f === 'mouvements' ? cle(a.mouvement) : f === 'musees' ? cle(a.lieuConservation) : epoqueDe(a.annee);
  return valeur !== null && valeur !== '' && liste.includes(valeur);
}

/** Les œuvres qui respectent la restriction (on peut en ignorer une famille, pour compter les choix encore possibles dans celle-ci). */
export function filtrer(jouables: readonly Artwork[], r: ReglagesQuiAPeint, ignorer?: Facette): Artwork[] {
  const facettes: Facette[] = ['mouvements', 'epoques', 'musees'];
  return jouables.filter((a) => facettes.every((f) => f === ignorer || correspond(a, r, f)));
}

export interface ChoixFacette {
  valeur: string;
  /** Nombre d'œuvres jouables que ce choix donnerait, compte tenu des autres restrictions. */
  nb: number;
}

function valeurDe(a: Artwork, f: Facette): string | null {
  const v = f === 'mouvements' ? cle(a.mouvement) : f === 'musees' ? cle(a.lieuConservation) : epoqueDe(a.annee);
  return v ? v : null;
}

/** Les choix proposés pour une famille. Un choix sans œuvre disparaît, sauf s'il est déjà coché (on doit pouvoir le décocher). */
export function choixPour(jouables: readonly Artwork[], r: ReglagesQuiAPeint, f: Facette): ChoixFacette[] {
  const compte = new Map<string, number>();
  for (const a of filtrer(jouables, r, f)) {
    const v = valeurDe(a, f);
    if (v) compte.set(v, (compte.get(v) ?? 0) + 1);
  }
  for (const v of r[f]) if (!compte.has(v)) compte.set(v, 0);
  const choix = [...compte].map(([valeur, nb]) => ({ valeur, nb }));
  if (f === 'epoques') return choix.sort((x, y) => rangEpoque(x.valeur) - rangEpoque(y.valeur));
  return choix.sort((x, y) => y.nb - x.nb || x.valeur.localeCompare(y.valeur, 'fr'));
}

export interface Disponibilite {
  oeuvres: number;
  artistes: number;
  faisable: boolean;
}

/** Ce que la restriction laisse : de quoi faire une partie, ou non. */
export function disponibilite(jouables: readonly Artwork[], r: ReglagesQuiAPeint): Disponibilite {
  const pool = filtrer(jouables, r);
  const artistes = new Set(pool.map((a) => a.artiste)).size;
  return { oeuvres: pool.length, artistes, faisable: pool.length >= MIN_OEUVRES && artistes >= MIN_ARTISTES };
}

/** Pour chaque artiste : ses dates (« 1840-1926 »), telles qu'elles figurent dans le catalogue (la plus fréquente si elles diffèrent). Pas d'entrée s'il n'y en a aucune. */
export function anneesArtistes(jouables: readonly Artwork[]): Record<string, string> {
  const parArtiste = new Map<string, Map<string, number>>();
  for (const a of jouables) {
    const an = cle(a.artisteAnnees);
    if (!an) continue;
    const m = parArtiste.get(a.artiste) ?? new Map<string, number>();
    m.set(an, (m.get(an) ?? 0) + 1);
    parArtiste.set(a.artiste, m);
  }
  const res: Record<string, string> = {};
  for (const [artiste, m] of parArtiste) {
    res[artiste] = [...m].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], 'fr'))[0][0];
  }
  return res;
}

/** Les questions d'une partie, tirées parmi les œuvres que les réglages autorisent (les autres noms proposés viennent de la même sélection). Vide si la sélection est trop mince. */
export function genererQuestionsReglees(artworks: Artwork[], r: ReglagesQuiAPeint, nombre: number = 10): QuestionQuiAPeint[] {
  const pool = filtrer(oeuvresJouables(artworks), r);
  if (!disponibilite(pool, REGLAGES_DEFAUT).faisable) return [];
  return genererQuestionsQuiAPeint(pool, nombre);
}

/** Le résumé d'une famille de choix : « Tous », le choix unique, ou « 3 mouvements ». */
export function resumeFamille(liste: readonly string[], pluriel: string): string {
  if (liste.length === 0) return 'Tous';
  if (liste.length === 1) return liste[0];
  return `${liste.length} ${pluriel}`;
}
