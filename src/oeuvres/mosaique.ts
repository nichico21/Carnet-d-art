import { Artwork } from '../types/artwork';
import { RATIO_MAX, RATIO_MIN, ratioDimensions, ratioOeuvre } from './rangees';

// La grille du catalogue en « mosaïque » : des blocs de deux colonnes (trois sur tablette) où une grande œuvre voisine avec
// des œuvres empilées. Les largeurs des colonnes sont calculées pour que toutes finissent exactement à la même hauteur :
// le bloc est un rectangle plein, et chaque œuvre garde ses proportions réelles, sans recadrage.
// L'ordre des œuvres est respecté d'un bloc à l'autre ; dans un bloc, seule leur place change.

/** Hauteur visée pour un bloc, en proportion de sa largeur : plus elle est grande, plus les œuvres sont grandes. */
const HAUTEUR_VISEE = 0.78;
const HAUTEUR_MIN = 0.45;
const HAUTEUR_MAX = 1.15;
/** Une colonne n'est jamais plus étroite que cette part de la largeur du bloc (partagée entre les colonnes). */
const PART_MIN_COLONNE = 0.56;
/** À partir de ce rapport largeur / hauteur, une œuvre peut occuper toute la largeur à elle seule. */
const RATIO_PANORAMA = 1.9;
/** À partir de cette largeur d'écran (en points), les blocs ont trois colonnes. */
const LARGEUR_TABLETTE = 600;

/** Nombre d'œuvres dans chaque colonne. */
const MODELES_TELEPHONE = [[1, 2], [2, 1], [1, 3], [3, 1], [2, 2], [2, 3], [3, 2], [1, 1], [1]];
const MODELES_TABLETTE = [[1, 2, 1], [2, 1, 2], [1, 2, 2], [2, 2, 1], [2, 1, 1], [1, 1, 2], [2, 3, 2], [1, 1, 1], [1, 2], [2, 1], [1, 1], [1]];

export interface CaseMosaique {
  artwork: Artwork;
  x: number;
  y: number;
  largeur: number;
  hauteur: number;
  /** false : proportions inconnues ou extrêmes, il faut montrer l'image entière dans sa case plutôt que la remplir. */
  proportionsSures: boolean;
}

export interface BlocMosaique {
  key: string;
  hauteur: number;
  cases: CaseMosaique[];
}

interface Colonne {
  largeur: number;
  indices: number[];
}

/** Toutes les façons de répartir les œuvres entre les colonnes, en gardant leur ordre de haut en bas dans chacune. */
function repartitions(modele: readonly number[]): number[][][] {
  const total = modele.reduce((s, n) => s + n, 0);
  const resultat: number[][][] = [];
  const colonnes: number[][] = modele.map(() => []);
  const placer = (i: number) => {
    if (i === total) {
      resultat.push(colonnes.map((c) => [...c]));
      return;
    }
    colonnes.forEach((c, k) => {
      if (c.length === modele[k]) return;
      c.push(i);
      placer(i + 1);
      c.pop();
    });
  };
  placer(0);
  return resultat;
}

const preparer = (modeles: number[][]) =>
  modeles.map((modele) => ({ nom: modele.join('-'), taille: modele.reduce((s, n) => s + n, 0), repartitions: repartitions(modele) }));
const TELEPHONE = preparer(MODELES_TELEPHONE);
const TABLETTE = preparer(MODELES_TABLETTE);

/** La hauteur commune à toutes les colonnes et la largeur de chacune, pour remplir exactement la largeur disponible. */
function ajuster(ratios: number[], repartition: number[][], largeur: number, ecart: number): { hauteur: number; colonnes: Colonne[] } {
  // Une colonne de largeur l a pour hauteur l × s + ses écarts, où s est la somme des (hauteur / largeur) de ses œuvres
  const sommes = repartition.map((c) => c.reduce((s, i) => s + 1 / ratios[i], 0));
  const ecarts = repartition.map((c) => ecart * (c.length - 1));
  const disponible = largeur - ecart * (repartition.length - 1);
  const hauteur = (disponible + sommes.reduce((t, s, k) => t + ecarts[k] / s, 0)) / sommes.reduce((t, s) => t + 1 / s, 0);
  return { hauteur, colonnes: repartition.map((indices, k) => ({ indices, largeur: (hauteur - ecarts[k]) / sommes[k] })) };
}

/** Range les œuvres en blocs : pour chacun, on retient la disposition la plus équilibrée, en évitant de répéter la précédente. */
export function construireMosaique(oeuvres: readonly Artwork[], { largeur, ecart = 3 }: { largeur: number; ecart?: number }): BlocMosaique[] {
  const blocs: BlocMosaique[] = [];
  if (!(largeur > 0)) return blocs;
  const tablette = largeur >= LARGEUR_TABLETTE;
  const modeles = tablette ? TABLETTE : TELEPHONE;
  const visee = HAUTEUR_VISEE * (tablette ? 0.75 : 1);
  const ratios = oeuvres.map(ratioOeuvre);

  let precedent = '';
  let avantDernier = '';
  let debut = 0;
  while (debut < oeuvres.length) {
    const reste = oeuvres.length - debut;
    let meilleur: { cout: number; nom: string; taille: number; hauteur: number; colonnes: Colonne[] } | null = null;

    for (const modele of modeles) {
      if (modele.taille > reste) continue;
      const locaux = ratios.slice(debut, debut + modele.taille);
      if (modele.taille === 1 && locaux[0] < RATIO_PANORAMA && reste > 1) continue;
      for (const repartition of modele.repartitions) {
        const { hauteur, colonnes } = ajuster(locaux, repartition, largeur, ecart);
        const h = hauteur / largeur;
        const plusEtroite = Math.min(...colonnes.map((c) => c.largeur)) / largeur;
        const partMin = PART_MIN_COLONNE / colonnes.length;

        let cout = modele.taille === 1 ? 0.15 : Math.abs(h - visee);
        if (modele.taille > 1 && (h < HAUTEUR_MIN || h > HAUTEUR_MAX)) cout += 3;
        if (plusEtroite < partMin) cout += 2 + (partMin - plusEtroite) * 10;
        // des œuvres simplement côte à côte forment une ligne : on ne le fait que faute de mieux
        if (modele.taille > 1 && modele.taille === colonnes.length) cout += 0.4;
        if (modele.nom === precedent) cout += 0.3;
        else if (modele.nom === avantDernier) cout += 0.1;
        if (reste - modele.taille === 1) cout += 0.3; // ne pas laisser une œuvre seule à la fin
        if (!meilleur || cout < meilleur.cout) meilleur = { cout, nom: modele.nom, taille: modele.taille, hauteur, colonnes };
      }
    }
    if (!meilleur) break;

    // Une dernière œuvre seule ne doit pas remplir tout l'écran ; une paire de colonnes très hautes non plus
    const echelle = Math.min(1, (HAUTEUR_MAX * largeur) / meilleur.hauteur, meilleur.taille === 1 ? (visee * largeur) / meilleur.hauteur : 1);
    const cases: CaseMosaique[] = [];
    let x = 0;
    for (const colonne of meilleur.colonnes) {
      let y = 0;
      for (const i of colonne.indices) {
        const artwork = oeuvres[debut + i];
        const reel = ratioDimensions(artwork.dimensions);
        const hauteur = colonne.largeur / ratios[debut + i];
        cases.push({
          artwork,
          x: x * echelle,
          y: y * echelle,
          largeur: colonne.largeur * echelle,
          hauteur: hauteur * echelle,
          proportionsSures: reel !== null && reel >= RATIO_MIN && reel <= RATIO_MAX,
        });
        y += hauteur + ecart;
      }
      x += colonne.largeur + ecart;
    }
    blocs.push({ key: `m-${oeuvres[debut].id}`, hauteur: meilleur.hauteur * echelle, cases });
    avantDernier = precedent;
    precedent = meilleur.nom;
    debut += meilleur.taille;
  }
  return blocs;
}
