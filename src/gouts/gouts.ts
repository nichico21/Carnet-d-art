import { Artwork } from '../types/artwork';

/** Les angles d'analyse proposés dans « Mes goûts ». */
export type Dimension = 'mouvement' | 'artiste' | 'musee' | 'epoque' | 'ville';

export const DIMENSIONS: readonly Dimension[] = ['mouvement', 'artiste', 'musee', 'epoque', 'ville'];

export const LIBELLES_DIMENSION: Record<Dimension, string> = {
  mouvement: 'Mouvements',
  artiste: 'Artistes',
  musee: 'Musées',
  epoque: 'Époques',
  ville: 'Villes',
};

export interface LigneRepartition {
  libelle: string;
  nombre: number;
  /** Largeur de la barre, de 0 à 1 (la plus grande vaut 1). */
  part: number;
}

export interface Repartition {
  lignes: LigneRepartition[];
  /** Nombre d'œuvres qui ont une valeur pour cet angle. */
  total: number;
}

const ROMAINS: [string, number][] = [['XXI', 21], ['XX', 20], ['XIX', 19], ['XVIII', 18], ['XVII', 17], ['XVI', 16], ['XV', 15], ['XIV', 14], ['XIII', 13], ['XII', 12], ['XI', 11], ['X', 10], ['IX', 9], ['VIII', 8], ['VII', 7], ['VI', 6], ['V', 5], ['IV', 4], ['III', 3], ['II', 2], ['I', 1]];

const romain = (siecle: number): string => ROMAINS.find(([, n]) => n === siecle)?.[0] ?? '';

/**
 * L'époque d'une œuvre, en siècle (« XIXe siècle »), déduite de sa date :
 * « 1889 », « vers 1650 », « 1503-1519 » (la première année compte) ou « XVIIe siècle ».
 * Vide si la date est absente ou illisible.
 */
export function epoqueDe(annee: string | undefined): string {
  if (!annee) return '';
  const an = /(?<![\d])(\d{3,4})(?![\d])/.exec(annee);
  if (an) {
    const siecle = Math.floor((Number(an[1]) - 1) / 100) + 1;
    const r = romain(siecle);
    return r ? `${r}${siecle === 1 ? 'er' : 'e'} siècle` : '';
  }
  const sr = /\b(XXI|XX|XIX|XVIII|XVII|XVI|XV|XIV|XIII|XII|XI|X|IX|VIII|VII|VI|V|IV|III|II|I)(?:e|er)\b/.exec(annee);
  if (sr) {
    const siecle = ROMAINS.find(([r]) => r === sr[1])?.[1] ?? 0;
    return `${sr[1]}${siecle === 1 ? 'er' : 'e'} siècle`;
  }
  return '';
}

/** La valeur d'une œuvre pour un angle d'analyse (vide si elle n'est pas renseignée). */
export function valeurDe(oeuvre: Artwork, dimension: Dimension): string {
  switch (dimension) {
    case 'mouvement':
      return oeuvre.mouvement?.trim() ?? '';
    case 'artiste':
      return oeuvre.artiste?.trim() ?? '';
    case 'musee':
      return oeuvre.lieuConservation?.trim() ?? '';
    case 'epoque':
      return epoqueDe(oeuvre.annee);
    case 'ville':
      return oeuvre.ville?.trim() ?? '';
  }
}

/**
 * Les valeurs les plus fréquentes parmi les œuvres, de la plus fréquente à la moins fréquente
 * (à égalité, par ordre alphabétique). Au-delà de `max` lignes, le reste est regroupé en « Autres ».
 */
export function repartition(oeuvres: readonly Artwork[], dimension: Dimension, max = 8): Repartition {
  const compte = new Map<string, number>();
  let total = 0;
  for (const o of oeuvres) {
    const v = valeurDe(o, dimension);
    if (!v) continue;
    total += 1;
    compte.set(v, (compte.get(v) ?? 0) + 1);
  }
  const triees = [...compte.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr'));
  let lignes: { libelle: string; nombre: number }[] = triees.map(([libelle, nombre]) => ({ libelle, nombre }));
  if (lignes.length > max) {
    const reste = lignes.slice(max - 1).reduce((s, l) => s + l.nombre, 0);
    lignes = [...lignes.slice(0, max - 1), { libelle: 'Autres', nombre: reste }];
  }
  const plusGrand = Math.max(1, ...lignes.map((l) => l.nombre));
  return { total, lignes: lignes.map((l) => ({ ...l, part: l.nombre / plusGrand })) };
}
