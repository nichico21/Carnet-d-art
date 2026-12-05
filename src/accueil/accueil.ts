import { Artwork } from '../types/artwork';
import { Artiste } from '../types/artiste';
import { ContenuVeille } from '../types/veille';
import { Exposition } from '../types/exposition';
import { formaterDate, statutExposition } from '../expositions/dates';
import { oeuvreAffichable } from '../artistes/artistes';

// Logique de la page d'accueil : tirages du jour, textes courts, dates relatives.

// ---------- tirage stable pour la journée ----------

/** Nombre stable tiré d'un texte (ici le jour AAAA-MM-JJ). */
export function graineDe(texte: string): number {
  let h = 2166136261;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function generateur(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mélange identique pour un même jour (et un même sel), différent d'un jour à l'autre. La liste d'origine est intacte. */
export function melangerSelonJour<T>(elements: readonly T[], jour: string, sel: string = ''): T[] {
  const alea = generateur(graineDe(jour + sel));
  const copie = [...elements];
  for (let i = copie.length - 1; i > 0; i--) {
    const j = Math.floor(alea() * (i + 1));
    const temp = copie[i];
    copie[i] = copie[j];
    copie[j] = temp;
  }
  return copie;
}

// ---------- bandeau « L'œuvre du jour » ----------

export interface OptionsOeuvresDuJour {
  /** Identifiants choisis à la main ; ils passent avant toute sélection automatique. */
  choisies?: readonly string[];
  nombre?: number;
}

/**
 * Les œuvres du bandeau pour un jour donné. Ordre de préférence : les œuvres choisies, puis les œuvres
 * validées (elles ont des textes), puis toutes les autres ; jamais d'œuvre sans image ni à contenu sensible.
 * Un artiste n'apparaît qu'une fois tant qu'il reste d'autres artistes.
 */
export function oeuvresDuJour(artworks: readonly Artwork[], jour: string, options: OptionsOeuvresDuJour = {}): Artwork[] {
  const { choisies = [], nombre = 3 } = options;
  const affichables = artworks.filter(oeuvreAffichable);
  const parId = new Map(affichables.map((a) => [a.id, a] as const));
  const choisiesOk = choisies.map((id) => parId.get(id)).filter((a): a is Artwork => a !== undefined);
  const dejaChoisies = new Set(choisiesOk.map((a) => a.id));
  const validees = affichables.filter((a) => a.statut === 'valide' && !dejaChoisies.has(a.id));
  const reste = affichables.filter((a) => a.statut !== 'valide' && !dejaChoisies.has(a.id));

  const ordre = [
    ...melangerSelonJour(choisiesOk, jour, 'c'),
    ...melangerSelonJour(validees, jour, 'v'),
    ...melangerSelonJour(reste, jour, 'r'),
  ];

  const retenues: Artwork[] = [];
  const artistes = new Set<string>();
  for (const a of ordre) {
    if (retenues.length >= nombre) break;
    if (artistes.has(a.artiste)) continue;
    artistes.add(a.artiste);
    retenues.push(a);
  }
  for (const a of ordre) {
    if (retenues.length >= nombre) break;
    if (!retenues.includes(a)) retenues.push(a);
  }
  return retenues;
}

/**
 * Première phrase d'un texte, raccourcie à un mot près si elle dépasse `max` caractères.
 * Une phrase se termine par . ! ou ? suivi d'une majuscule : « c. 1665 » ou « env. 30 cm » ne coupent pas.
 */
export function premierePhrase(texte: string, max: number): string {
  const propre = texte.replace(/\s+/g, ' ').trim();
  if (!propre) return '';
  const fin = propre.search(/[.!?](?:\s+(?=[A-ZÀ-ÖØ-Þ«“"'(])|$)/);
  const phrase = fin >= 0 ? propre.slice(0, fin + 1) : propre;
  if (phrase.length <= max) return phrase;
  const coupe = phrase.slice(0, max);
  const espace = coupe.lastIndexOf(' ');
  const net = espace > max * 0.5 ? coupe.slice(0, espace) : coupe;
  return `${net.replace(/[\s,;:.!?-]+$/, '')}…`;
}

/** Le petit texte du bandeau : celui que tu as écrit, sinon la première phrase de « Pourquoi ça compte » ou de la description. */
export function teaserDe(oeuvre: Artwork, accroches: Readonly<Record<string, string>> = {}, max: number = 150): string {
  const edito = accroches[oeuvre.id];
  if (edito) return edito;
  return premierePhrase(oeuvre.pourquoiCaCompte || oeuvre.description || '', max);
}

// ---------- « Découvrez de nouveaux horizons » ----------

const PARTICULES = new Set(['de', 'du', 'des', 'da', 'di', 'del', 'della', 'van', 'von', 'der', 'den', 'le', 'la', 'el', 'al', 'ibn', 'ter', 'ten']);

/** « Claude Monet » -> « Monet » ; « Vincent van Gogh » -> « van Gogh » ; « El Greco » reste entier. */
export function nomCourt(nom: string): string {
  const mots = nom.trim().split(/\s+/).filter(Boolean);
  if (mots.length <= 1) return mots[0] ?? '';
  if (mots.length === 2 && PARTICULES.has(mots[0].toLowerCase())) return mots.join(' ');
  let debut = mots.length - 1;
  while (debut > 1 && PARTICULES.has(mots[debut - 1].toLowerCase())) debut--;
  return mots.slice(debut).join(' ');
}

/** Les artistes proposés ce jour-là, ceux qui ont une accroche d'abord. */
export function artistesADecouvrir(artistes: readonly Artiste[], jour: string, nombre: number = 8): Artiste[] {
  const melanges = melangerSelonJour(artistes, jour, 'a');
  const avec = melanges.filter((a) => !!a.accroche);
  const sans = melanges.filter((a) => !a.accroche);
  return [...avec, ...sans].slice(0, nombre);
}

// ---------- Veille culturelle ----------

/** « 2026-10-25T08:00:00Z » ou « 2026-10-25 » -> « 2026-10-25 » ; null si la date est absente ou illisible. */
export function jourDeVeille(date: string | undefined): string | null {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(date ?? '');
  return m ? m[1] : null;
}

/** Les derniers contenus, du plus récent au plus ancien (ceux sans image sont gardés : la carte les illustre d'une icône). */
export function veillePourAccueil(contenus: readonly ContenuVeille[], max: number = 6): ContenuVeille[] {
  return contenus
    .slice()
    .sort((a, b) => (jourDeVeille(b.dateAjout) ?? '').localeCompare(jourDeVeille(a.dateAjout) ?? ''))
    .slice(0, max);
}

function jourPrecedent(jour: string): string {
  const [a, m, j] = jour.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, j - 1)).toISOString().slice(0, 10);
}

/** « Aujourd'hui », « Hier », sinon « 3 oct. 2026 » ; vide si la date est absente ou illisible. */
export function libelleDateRelative(date: string | undefined, aujourdhui: string): string {
  const jour = jourDeVeille(date);
  if (!jour) return '';
  if (jour === aujourdhui) return "Aujourd'hui";
  if (jour === jourPrecedent(aujourdhui)) return 'Hier';
  return formaterDate(jour, true);
}

// ---------- « Les expos à ne pas rater » ----------

export interface ExpoChoisie {
  exposition: Exposition;
  /** Vrai quand l'exposition n'a pas encore commencé (aucune n'est en cours). */
  aVenir: boolean;
}

/**
 * L'exposition en cours tirée pour l'accueil ; à défaut, la prochaine à venir. Une exposition passée n'est jamais
 * proposée. Retourne null quand il n'y a ni exposition en cours ni exposition à venir.
 */
export function expoAMettreEnAvant(expositions: readonly Exposition[], aujourdhui: string, aLaUne: Exposition | null): ExpoChoisie | null {
  if (aLaUne) return { exposition: aLaUne, aVenir: false };
  const prochaine = expositions
    .filter((e) => statutExposition(e.dateDebut, e.dateFin, aujourdhui) === 'a_venir')
    .sort((a, b) => a.dateDebut.localeCompare(b.dateDebut))[0];
  return prochaine ? { exposition: prochaine, aVenir: true } : null;
}
