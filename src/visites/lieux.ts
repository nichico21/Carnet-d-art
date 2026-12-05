// Chercher un musée par son nom pour y situer une visite hors exposition.

export interface LieuPropose {
  id: string;
  nom: string;
  ville?: string;
  imageUrl?: string;
}

const sansAccents = (t: string): string =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** « Musée du Louvre, Paris » : le nom et la ville, tels qu'on les écrit sur la visite. */
export const libelleLieu = (lieu: LieuPropose): string => [lieu.nom, lieu.ville].filter(Boolean).join(', ');

/**
 * Les lieux qui correspondent à ce qu'on tape, sans tenir compte des accents ni des majuscules : d'abord ceux dont le nom commence par la saisie,
 * puis ceux qui la contiennent (dans le nom ou la ville), chacun dans l'ordre alphabétique. Rien tant qu'on n'a rien tapé.
 */
export function chercherLieux(saisie: string, lieux: readonly LieuPropose[], max = 6): LieuPropose[] {
  const q = sansAccents(saisie);
  if (!q) return [];
  const debut: LieuPropose[] = [];
  const contient: LieuPropose[] = [];
  for (const l of lieux) {
    const nom = sansAccents(l.nom);
    if (nom.startsWith(q)) debut.push(l);
    else if (nom.includes(q) || sansAccents(l.ville ?? '').includes(q)) contient.push(l);
  }
  const alpha = (a: LieuPropose, b: LieuPropose) => sansAccents(a.nom).localeCompare(sansAccents(b.nom));
  return [...debut.sort(alpha), ...contient.sort(alpha)].slice(0, max);
}
