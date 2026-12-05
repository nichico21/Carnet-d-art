import { TypeContenuVeille } from '../types/veille';

// Les rubriques de la Veille (Œuvres, Artistes, Mouvements, Actualités et autres) et les catégories des contenus enregistrés.

/** Les valeurs du vocabulaire « rubriques_veille » (voir scripts/veille-rubriques.mjs). */
export const RUBRIQUES_VEILLE = ['Œuvres', 'Artistes', 'Mouvements', 'Musées', 'Actualités', 'Divers'] as const;
export type RubriqueVeille = (typeof RUBRIQUES_VEILLE)[number];

export function estRubrique(valeur: unknown): valeur is RubriqueVeille {
  return typeof valeur === 'string' && (RUBRIQUES_VEILLE as readonly string[]).includes(valeur);
}

/** Les anciens noms de rubriques, lus comme les nouveaux : l'écran reste juste même si les fiches ne sont pas encore migrées. */
const ANCIENNES_RUBRIQUES: Readonly<Record<string, RubriqueVeille>> = {
  'Articles dédiés à un artiste': 'Artistes',
  'Articles dédiés à un mouvement': 'Mouvements',
    'Actualités et autres': 'Divers',
};

/** La rubrique d'un contenu ; sans rubrique renseignée (ou inconnue), il est classé dans « Actualités et autres » : rien ne disparaît. */
export function rubriqueDe(contenu: { rubrique?: string | null }): RubriqueVeille {
  const valeur = contenu.rubrique;
  if (estRubrique(valeur)) return valeur;
  if (typeof valeur === 'string' && Object.prototype.hasOwnProperty.call(ANCIENNES_RUBRIQUES, valeur)) return ANCIENNES_RUBRIQUES[valeur];
    return 'Divers';
}

export function compterParRubrique(contenus: readonly { rubrique?: string | null }[]): Record<RubriqueVeille, number> {
  const compte: Record<RubriqueVeille, number> = { 'Œuvres': 0, Artistes: 0, Mouvements: 0, 'Musées': 0, 'Actualités': 0, Divers: 0 };
  for (const c of contenus) compte[rubriqueDe(c)] += 1;
  return compte;
}

export function contenusDeRubrique<T extends { rubrique?: string | null }>(contenus: readonly T[], rubrique: RubriqueVeille): T[] {
  return contenus.filter((c) => rubriqueDe(c) === rubrique);
}

// ---------- contenus enregistrés ----------

export type CategorieEnregistree = 'aLire' | 'aEcouter' | 'aRegarder';

export const LIBELLES_CATEGORIE: Record<CategorieEnregistree, string> = {
  aLire: 'À lire',
  aEcouter: 'À écouter',
  aRegarder: 'À regarder',
};

/** Les articles et les expositions se lisent, les podcasts s'écoutent, les documentaires et les vidéos se regardent. */
export function categorieEnregistree(type: TypeContenuVeille): CategorieEnregistree {
  if (type === 'podcast') return 'aEcouter';
  if (type === 'documentaire' || type === 'video') return 'aRegarder';
  return 'aLire';
}

/** Les contenus enregistrés, dans l'ordre donné, éventuellement d'une seule catégorie. */
export function contenusEnregistres<T extends { id: string; type: TypeContenuVeille }>(contenus: readonly T[], enregistres: Readonly<Record<string, boolean>>, categorie?: CategorieEnregistree): T[] {
  return contenus.filter((c) => enregistres[c.id] === true && (categorie === undefined || categorieEnregistree(c.type) === categorie));
}

export function compterEnregistres(contenus: readonly { id: string; type: TypeContenuVeille }[], enregistres: Readonly<Record<string, boolean>>): Record<CategorieEnregistree, number> & { total: number } {
  const compte = { aLire: 0, aEcouter: 0, aRegarder: 0, total: 0 };
  for (const c of contenusEnregistres(contenus, enregistres)) {
    compte[categorieEnregistree(c.type)] += 1;
    compte.total += 1;
  }
  return compte;
}

// ---------- la page « liste de contenus » ----------

export type ListeContenusParams = { mode: 'enregistres'; categorie?: CategorieEnregistree } | { mode: 'rubrique'; rubrique: RubriqueVeille };

export function titreListe(params: ListeContenusParams): string {
  if (params.mode === 'rubrique') return params.rubrique;
  return params.categorie ? LIBELLES_CATEGORIE[params.categorie] : 'Contenus enregistrés';
}

/** « Aucun contenu », « 1 contenu », « 8 contenus ». */
export function libelleNombre(n: number): string {
  if (n <= 0) return 'Aucun contenu';
  return `${n} ${n > 1 ? 'contenus' : 'contenu'}`;
}

// ---------- le grand visuel ----------

/** Les contenus du grand visuel : les plus récents, ceux qui ont une image d'abord (sans changer leur ordre). */
export function selectionBandeau<T extends { imageUrl?: string }>(contenus: readonly T[], nombre: number = 5): T[] {
  return [...contenus.filter((c) => !!c.imageUrl), ...contenus.filter((c) => !c.imageUrl)].slice(0, nombre);
}
