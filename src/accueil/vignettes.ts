import { Artwork } from '../types/artwork';
import { oeuvreAffichable } from '../artistes/artistes';
import { melangerSelonJour } from './accueil';

// Œuvres de la rubrique « Découvrez de nouveaux horizons » : des vignettes carrées, donc des œuvres de format proche du carré.

/**
 * Rapport entre le petit et le grand côté d'après le texte des dimensions (« 73,7 × 92,1 cm » donne 0,80).
 * Il ne dépend ni de l'unité ni de l'ordre hauteur × largeur. null si le texte n'a pas deux nombres exploitables.
 */
export function rapportDimensions(dimensions?: string): number | null {
  const m = /(\d+(?:[.,]\d+)?)\s*[×xX*]\s*(\d+(?:[.,]\d+)?)/.exec(dimensions ?? '');
  if (!m) return null;
  const a = parseFloat(m[1].replace(',', '.'));
  const b = parseFloat(m[2].replace(',', '.'));
  if (!(a > 0) || !(b > 0)) return null;
  return Math.min(a, b) / Math.max(a, b);
}

/** Vrai si l'œuvre est « plutôt carrée » : son rapport est d'au moins `seuil` (0,75 = au plus 4 pour 3). Dimensions inconnues : faux. */
export function estPresqueCarree(oeuvre: Pick<Artwork, 'dimensions'>, seuil: number = 0.75): boolean {
  const rapport = rapportDimensions(oeuvre.dimensions);
  return rapport !== null && rapport >= seuil;
}

/** Une œuvre dont le titre et l'artiste sont lisibles (ni code Wikidata, ni « à corriger », ni artiste inconnu). */
export function oeuvreLisible(oeuvre: Pick<Artwork, 'titre' | 'artiste'>): boolean {
  const titre = oeuvre.titre.trim();
  const artiste = oeuvre.artiste.trim();
  return (
    titre !== '' &&
    !/^Q\d+/.test(titre) &&
    artiste !== '' &&
    artiste !== 'Artiste inconnu' &&
    !/^Q\d+/.test(artiste) &&
    !/^https?:\/\//.test(artiste) &&
    !artiste.includes('(à corriger)')
  );
}

export interface OptionsVignettes {
  nombre?: number;
  /** Œuvres à ne pas proposer (par exemple celle du bandeau). */
  exclure?: readonly string[];
}

/** Les œuvres du jour pour les vignettes : affichables, lisibles, de format presque carré, un seul artiste chacune. */
export function oeuvresPourVignettes(artworks: readonly Artwork[], jour: string, options: OptionsVignettes = {}): Artwork[] {
  const { nombre = 8, exclure = [] } = options;
  const ecartees = new Set(exclure);
  const candidates = artworks.filter((a) => !ecartees.has(a.id) && oeuvreAffichable(a) && oeuvreLisible(a) && estPresqueCarree(a));
  const retenues: Artwork[] = [];
  const artistes = new Set<string>();
  for (const a of melangerSelonJour(candidates, jour, 'vig')) {
    if (retenues.length >= nombre) break;
    if (artistes.has(a.artiste)) continue;
    artistes.add(a.artiste);
    retenues.push(a);
  }
  return retenues;
}
