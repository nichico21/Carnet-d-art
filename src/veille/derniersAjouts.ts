import { CategorieEnregistree, categorieEnregistree } from './rubriques';
import { ContenuVeille } from '../types/veille';

// L'onglet « Derniers ajouts » : filtre par type de contenu et par date de publication.

// ---------- les puces de type ----------

export type FiltreType = 'tous' | CategorieEnregistree;

/**
 * Les puces, dans l'ordre. Elles reprennent le regroupement des contenus enregistrés : les articles (et les expositions)
 * se lisent, les podcasts s'écoutent, les documentaires et les vidéos se regardent. Aucun contenu n'est perdu.
 */
export const FILTRES_TYPE: ReadonlyArray<{ cle: FiltreType; libelle: string }> = [
  { cle: 'tous', libelle: 'Tous' },
  { cle: 'aLire', libelle: 'Articles' },
  { cle: 'aEcouter', libelle: 'Podcasts' },
  { cle: 'aRegarder', libelle: 'Documentaires' },
];

// ---------- les périodes ----------

export type PeriodeVeille = 'toutes' | 'aujourdhui' | 'deuxJours' | 'semaine' | 'mois';

/**
 * Les périodes proposées. `jours` est la largeur de la fenêtre, aujourd'hui compris : « 7 derniers jours » couvre aujourd'hui
 * et les 6 jours d'avant. Ce sont des fenêtres glissantes, pas des semaines ou des mois du calendrier (le 1er du mois,
 * « ce mois-ci » ne contiendrait presque rien).
 */
export const PERIODES: ReadonlyArray<{ cle: PeriodeVeille; libelle: string; jours?: number }> = [
  { cle: 'toutes', libelle: 'Toutes les dates' },
  { cle: 'aujourdhui', libelle: "Aujourd'hui", jours: 1 },
  { cle: 'deuxJours', libelle: '2 derniers jours', jours: 2 },
  { cle: 'semaine', libelle: '7 derniers jours', jours: 7 },
  { cle: 'mois', libelle: '30 derniers jours', jours: 30 },
];

/**
 * Un contenu sans date de publication connue est daté de son ajout. Sans ce repli, il disparaîtrait de toutes les périodes ;
 * avec lui, un contenu ancien ajouté récemment peut apparaître comme récent. Mets false pour ne retenir que les dates de publication.
 */
export const DATE_AJOUT_A_DEFAUT = true;

// ---------- dates ----------

/** « 2026-10-25T08:00:00Z » ou « 2026-10-25 » -> « 2026-10-25 » ; null si la date est absente ou illisible. */
export function jourDe(date: string | null | undefined): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date ?? '');
  if (!m) return null;
  const mois = Number(m[2]);
  const jour = Number(m[3]);
  return mois >= 1 && mois <= 12 && jour >= 1 && jour <= 31 ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

const enJours = (jour: string): number => {
  const [a, m, j] = jour.split('-').map(Number);
  return Date.UTC(a, m - 1, j) / 86_400_000;
};

/** Nombre de jours entre un jour et aujourd'hui (0 = aujourd'hui, 1 = hier ; négatif pour une date à venir). */
export function ageEnJours(jour: string, aujourdhui: string): number {
  return Math.round(enJours(aujourdhui) - enJours(jour));
}

/** La date qui compte pour un contenu : sa publication, à défaut son ajout (voir DATE_AJOUT_A_DEFAUT). */
export function dateEffective(contenu: Pick<ContenuVeille, 'datePublication' | 'dateAjout'>, ajoutParDefaut: boolean = DATE_AJOUT_A_DEFAUT): string | null {
  return jourDe(contenu.datePublication) ?? (ajoutParDefaut ? jourDe(contenu.dateAjout) : null);
}

// ---------- filtrage ----------

export interface OptionsFiltre {
  type: FiltreType;
  periode: PeriodeVeille;
  /** Aujourd'hui, au format AAAA-MM-JJ. */
  aujourdhui: string;
  ajoutParDefaut?: boolean;
}

/**
 * Les contenus du type et de la période choisis, du plus récent au plus ancien (à date égale, le plus récemment ajouté
 * d'abord). Une date à venir compte comme récente. Hors période « toutes », un contenu sans date n'apparaît pas.
 */
export function filtrerDerniersAjouts<T extends Pick<ContenuVeille, 'type' | 'datePublication' | 'dateAjout'>>(contenus: readonly T[], options: OptionsFiltre): T[] {
  const { type, periode, aujourdhui, ajoutParDefaut = DATE_AJOUT_A_DEFAUT } = options;
  const jours = PERIODES.find((p) => p.cle === periode)?.jours;

  return contenus
    .map((contenu, rang) => ({ contenu, rang, date: dateEffective(contenu, ajoutParDefaut) }))
    .filter(({ contenu, date }) => {
      if (type !== 'tous' && categorieEnregistree(contenu.type) !== type) return false;
      if (jours === undefined) return true;
      return date !== null && ageEnJours(date, aujourdhui) <= jours - 1;
    })
    .sort((a, b) => {
      if (a.date !== b.date) {
        if (a.date === null) return 1;
        if (b.date === null) return -1;
        return a.date < b.date ? 1 : -1;
      }
      const aj = jourDe(a.contenu.dateAjout) ?? '';
      const bj = jourDe(b.contenu.dateAjout) ?? '';
      if (aj !== bj) return aj < bj ? 1 : -1;
      return a.rang - b.rang;
    })
    .map(({ contenu }) => contenu);
}
