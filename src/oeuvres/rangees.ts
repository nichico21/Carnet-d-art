import { Artwork } from '../types/artwork';

// La grille du catalogue en « rangées justifiées » : chaque œuvre garde ses proportions réelles, sans aucun recadrage ;
// les œuvres d'une même rangée ont la même hauteur, et la rangée remplit exactement la largeur de l'écran.
// L'ordre des œuvres (aléatoire ou chronologique) est toujours respecté.

/** Une œuvre plus étroite ou plus large que ces limites est recadrée d'un peu (frises, triptyques, colonnes). */
export const RATIO_MIN = 0.45;
export const RATIO_MAX = 2.6;

/** Valeur prise pour une œuvre dont on ne connaît pas les dimensions : un carré. */
export const RATIO_PAR_DEFAUT = 1;

/**
 * Rapport largeur / hauteur d'après le texte des dimensions, écrit « hauteur × largeur cm » à la collecte
 * (« 84,1 × 152,4 cm » donne 1,81 : un tableau bien plus large que haut). null si le texte n'a pas deux nombres exploitables.
 */
export function ratioDimensions(dimensions?: string | null): number | null {
  const m = /(\d+(?:[.,]\d+)?)\s*[×xX*]\s*(\d+(?:[.,]\d+)?)/.exec(dimensions ?? '');
  if (!m) return null;
  const hauteur = parseFloat(m[1].replace(',', '.'));
  const largeur = parseFloat(m[2].replace(',', '.'));
  if (!(hauteur > 0) || !(largeur > 0)) return null;
  return largeur / hauteur;
}

/** Le rapport largeur / hauteur à utiliser pour afficher une œuvre : mesuré si on le connaît, sinon tiré des dimensions. */
export function ratioOeuvre(oeuvre: Pick<Artwork, 'dimensions'> & { ratio?: number }): number {
  const brut = typeof oeuvre.ratio === 'number' && oeuvre.ratio > 0 ? oeuvre.ratio : ratioDimensions(oeuvre.dimensions) ?? RATIO_PAR_DEFAUT;
  return Math.min(RATIO_MAX, Math.max(RATIO_MIN, brut));
}

export interface CaseRangee {
  artwork: Artwork;
  largeur: number;
}

export interface Rangee {
  key: string;
  hauteur: number;
  cases: CaseRangee[];
}

export interface OptionsRangees {
  /** Largeur disponible, en points. */
  largeur: number;
  /** Espace entre deux œuvres, horizontalement et verticalement. */
  ecart?: number;
  /** Hauteur visée pour une rangée. Plus elle est petite, plus il y a d'œuvres par rangée. */
  hauteurCible?: number;
  /** Une rangée n'est jamais plus haute que cela. */
  hauteurMax?: number;
}

/**
 * Range les œuvres, dans l'ordre, en rangées de hauteur voisine de `hauteurCible`. On ajoute des œuvres à la rangée jusqu'à
 * ce qu'elle devienne assez basse ; si la rangée est plus proche de la hauteur visée sans la dernière œuvre, celle-ci passe
 * à la rangée suivante. La dernière rangée, si elle est incomplète, n'est pas étirée.
 */
export function construireRangees(oeuvres: readonly Artwork[], options: OptionsRangees): Rangee[] {
  const { largeur, ecart = 3, hauteurCible = 170 } = options;
  const hauteurMax = options.hauteurMax ?? hauteurCible * 1.5;
  const rangees: Rangee[] = [];
  if (!(largeur > 0) || !(hauteurCible > 0)) return rangees;

  type Elt = { artwork: Artwork; ratio: number };
  const hauteurDe = (n: number, somme: number) => (largeur - ecart * (n - 1)) / somme;
  const fermer = (elts: Elt[], hauteur: number) => {
    rangees.push({
      key: `r-${elts[0].artwork.id}`,
      hauteur,
      cases: elts.map((e) => ({ artwork: e.artwork, largeur: e.ratio * hauteur })),
    });
  };

  let courante: Elt[] = [];
  let somme = 0;
  for (const artwork of oeuvres) {
    const ratio = ratioOeuvre(artwork);
    courante.push({ artwork, ratio });
    somme += ratio;
    const n = courante.length;
    const h = hauteurDe(n, somme);
    if (h > hauteurCible) continue; // la rangée n'est pas encore pleine

    if (n >= 2) {
      const hSans = hauteurDe(n - 1, somme - ratio);
      if (hSans <= hauteurMax && Math.abs(hSans - hauteurCible) < Math.abs(h - hauteurCible)) {
        // la rangée est plus proche de la hauteur visée sans la dernière œuvre : elle ouvre la rangée suivante
        const dernier = courante.pop() as Elt;
        fermer(courante, hSans);
        courante = [dernier];
        somme = dernier.ratio;
        if (hauteurDe(1, somme) <= hauteurCible) {
          // une œuvre très large peut remplir une rangée à elle seule
          fermer(courante, hauteurDe(1, somme));
          courante = [];
          somme = 0;
        }
        continue;
      }
    }
    fermer(courante, h);
    courante = [];
    somme = 0;
  }
  if (courante.length) fermer(courante, Math.min(hauteurDe(courante.length, somme), hauteurCible));
  return rangees;
}
