// Les collections : des albums d'œuvres que l'utilisateur compose lui-même, un peu comme les catégories d'enregistrements d'Instagram.
// Une œuvre peut être rangée dans plusieurs collections. Logique pure : ni React ni téléphone.

export const LONGUEUR_MAX_NOM = 40;

export interface Collection {
  id: string;
  nom: string;
  /** Les œuvres rangées, dans l'ordre où elles ont été ajoutées (la plus récente à la fin). */
  oeuvresIds: string[];
  creeLe: number;
}

/** Le nom proprement écrit : espaces superflus retirés, coupé à LONGUEUR_MAX_NOM. */
export function nettoyerNom(nom: unknown): string {
  if (typeof nom !== 'string') return '';
  return nom.replace(/\s+/g, ' ').trim().slice(0, LONGUEUR_MAX_NOM).trim();
}

const cle = (nom: string) => nettoyerNom(nom).toLowerCase();

/** Vrai si aucune autre collection ne porte déjà ce nom (sans tenir compte des majuscules). */
export function nomDisponible(collections: readonly Collection[], nom: string, sauf?: string): boolean {
  const k = cle(nom);
  return k !== '' && !collections.some((c) => c.id !== sauf && cle(c.nom) === k);
}

export function nouvelleCollection(params: { id: string; nom: string; maintenant?: number }): Collection | null {
  const nom = nettoyerNom(params.nom);
  if (!nom) return null;
  return { id: params.id, nom, oeuvresIds: [], creeLe: params.maintenant ?? Date.now() };
}

/** De la plus récemment créée à la plus ancienne. */
export const trierCollections = (collections: readonly Collection[]): Collection[] => [...collections].sort((a, b) => b.creeLe - a.creeLe);

export function avecOeuvre(c: Collection, idOeuvre: string): Collection {
  return c.oeuvresIds.includes(idOeuvre) ? c : { ...c, oeuvresIds: [...c.oeuvresIds, idOeuvre] };
}

export function sansOeuvre(c: Collection, idOeuvre: string): Collection {
  return c.oeuvresIds.includes(idOeuvre) ? { ...c, oeuvresIds: c.oeuvresIds.filter((id) => id !== idOeuvre) } : c;
}

export function renommee(c: Collection, nom: string): Collection {
  const propre = nettoyerNom(nom);
  return propre && propre !== c.nom ? { ...c, nom: propre } : c;
}

/** Les identifiants des collections qui contiennent cette œuvre. */
export const collectionsDeLOeuvre = (collections: readonly Collection[], idOeuvre: string): string[] => collections.filter((c) => c.oeuvresIds.includes(idOeuvre)).map((c) => c.id);

/** Les œuvres d'une collection, la plus récemment ajoutée en premier ; celles qui ne sont plus au catalogue sont écartées. */
export function oeuvresDeLaCollection<T extends { id: string }>(c: Collection, parId: ReadonlyMap<string, T>): T[] {
  const liste: T[] = [];
  for (let i = c.oeuvresIds.length - 1; i >= 0; i--) {
    const o = parId.get(c.oeuvresIds[i]);
    if (o) liste.push(o);
  }
  return liste;
}

/** Relit ce qui est enregistré sur le téléphone en écartant tout ce qui est invalide. */
export function nettoyerCollections(brut: unknown): Collection[] {
  if (!Array.isArray(brut)) return [];
  const vues = new Set<string>();
  const resultat: Collection[] = [];
  for (const b of brut) {
    if (!b || typeof b !== 'object') continue;
    const o = b as Record<string, unknown>;
    const nom = nettoyerNom(o.nom);
    if (typeof o.id !== 'string' || !o.id || vues.has(o.id) || !nom) continue;
    vues.add(o.id);
    const ids = Array.isArray(o.oeuvresIds) ? o.oeuvresIds.filter((x): x is string => typeof x === 'string' && x !== '') : [];
    resultat.push({ id: o.id, nom, oeuvresIds: [...new Set(ids)], creeLe: typeof o.creeLe === 'number' && Number.isFinite(o.creeLe) ? o.creeLe : 0 });
  }
  return resultat;
}
