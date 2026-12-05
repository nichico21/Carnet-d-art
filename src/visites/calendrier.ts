// Le calendrier mensuel du choix de la date : la grille d'un mois et les listes des menus. Les mois sont numérotés de 1 à 12.

export const NOMS_MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

/** Les jours de la semaine, du lundi au dimanche. */
export const JOURS_SEMAINE = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

const deuxChiffres = (n: number) => String(n).padStart(2, '0');

export interface JourCalendrier {
  annee: number;
  mois: number;
  jour: number;
}

/** « 2026-11-15 » devient { annee: 2026, mois: 11, jour: 15 } ; null si la date n'existe pas. */
export function decomposer(iso: string): JourCalendrier | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const [annee, mois, jour] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(annee, mois - 1, jour));
  return d.getUTCFullYear() === annee && d.getUTCMonth() === mois - 1 && d.getUTCDate() === jour ? { annee, mois, jour } : null;
}

export const isoDe = (annee: number, mois: number, jour: number): string => `${String(annee).padStart(4, '0')}-${deuxChiffres(mois)}-${deuxChiffres(jour)}`;

/** Le nombre de jours d'un mois (février compte 29 jours les années bissextiles). */
export const joursDuMois = (annee: number, mois: number): number => new Date(Date.UTC(annee, mois, 0)).getUTCDate();

/**
 * La grille d'un mois, semaine par semaine (le lundi en premier) : le numéro du jour, ou null pour les cases vides
 * avant le 1er et après le dernier jour. Chaque semaine compte sept cases.
 */
export function grilleDuMois(annee: number, mois: number): (number | null)[][] {
  const decalage = (new Date(Date.UTC(annee, mois - 1, 1)).getUTCDay() + 6) % 7;
  const cases: (number | null)[] = [...Array<null>(decalage).fill(null), ...Array.from({ length: joursDuMois(annee, mois) }, (_, i) => i + 1)];
  while (cases.length % 7 !== 0) cases.push(null);
  const semaines: (number | null)[][] = [];
  for (let i = 0; i < cases.length; i += 7) semaines.push(cases.slice(i, i + 7));
  return semaines;
}

/** Les années du menu, de la plus récente à la plus ancienne : un an devant nous, et trente ans derrière. */
export function anneesProposees(aujourdhui: string): number[] {
  const annee = decomposer(aujourdhui)?.annee ?? new Date().getFullYear();
  return Array.from({ length: 32 }, (_, i) => annee + 1 - i);
}
