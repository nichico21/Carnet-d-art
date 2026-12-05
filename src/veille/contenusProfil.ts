import { ContenuVeille, TypeContenuVeille } from '../types/veille';

export interface ContenusProfil {
  /** Enregistrés et pas encore consommés, du catalogue (ordre conservé). */
  enregistres: ContenuVeille[];
  /** Déjà lus, écoutés ou vus (enregistrés ou non). */
  consommes: ContenuVeille[];
  /** Ce qui reste à faire, par usage : la synthèse du haut. */
  aFaire: { aEcouter: number; aRegarder: number; aLire: number };
}

/**
 * Répartit les contenus de la veille entre « Enregistrés » (à faire) et « Consommés ».
 * Un contenu consommé quitte les enregistrés ; un identifiant absent du catalogue est ignoré.
 */
export function repartirContenus(catalogue: readonly ContenuVeille[], enregistres: Readonly<Record<string, boolean>>, consommes: Readonly<Record<string, boolean>>): ContenusProfil {
  const resultat: ContenusProfil = { enregistres: [], consommes: [], aFaire: { aEcouter: 0, aRegarder: 0, aLire: 0 } };
  for (const c of catalogue) {
    if (consommes[c.id] === true) {
      resultat.consommes.push(c);
      continue;
    }
    if (enregistres[c.id] !== true) continue;
    resultat.enregistres.push(c);
    if (c.type === 'podcast') resultat.aFaire.aEcouter += 1;
    else if (c.type === 'documentaire' || c.type === 'video') resultat.aFaire.aRegarder += 1;
    else if (c.type === 'article') resultat.aFaire.aLire += 1;
  }
  return resultat;
}

/** « écouté », « vu », « lu » : le participe qui convient au type de contenu. */
export function verbeConsomme(type: TypeContenuVeille): string {
  if (type === 'podcast') return 'écouté';
  if (type === 'article') return 'lu';
  return 'vu';
}
