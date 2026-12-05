// Logique pure de la vitrine des jeux (bandeau, « Les plus joués », « Classements »).
// Les chiffres de la communauté sont FICTIFS (aperçu visuel) : ils ne viennent d'aucun serveur.

import { PROFILS_DEMO } from '../demo/actualites';

interface JeuMin {
  id: string;
  disponible: boolean;
}

/** Les jeux du bandeau : d'abord ceux que l'on peut jouer, puis (s'il en manque) ceux qui arrivent bientôt. Au plus `max`. */
export function selectionBandeau<T extends JeuMin>(jeux: readonly T[], max: number): T[] {
  if (!(max >= 1)) return [];
  const dispo = jeux.filter((j) => j.disponible);
  const bientot = jeux.filter((j) => !j.disponible);
  return [...dispo, ...bientot].slice(0, Math.floor(max));
}

/** Nombre entier stable tiré d'un texte (même texte, même nombre, toujours). */
function empreinte(texte: string): number {
  let h = 7;
  for (let i = 0; i < texte.length; i++) h = (h * 31 + texte.charCodeAt(i)) % 1000003;
  return h;
}

/** Nombre de parties jouées, fictif mais stable, pour un jeu. */
export function partiesDemo(jeuId: string): number {
  return 1200 + (empreinte(jeuId) % 8800);
}

export interface LigneJeu<T> {
  rang: number;
  jeu: T;
  parties: number;
}

/** Les jeux jouables, du plus joué au moins joué (égalité : ordre de départ). Les jeux « bientôt » n'y figurent pas. */
export function classementJeuxDemo<T extends JeuMin>(jeux: readonly T[]): LigneJeu<T>[] {
  return jeux
    .filter((j) => j.disponible)
    .map((jeu, i) => ({ jeu, parties: partiesDemo(jeu.id), i }))
    .sort((a, b) => b.parties - a.parties || a.i - b.i)
    .map(({ jeu, parties }, k) => ({ rang: k + 1, jeu, parties }));
}

export interface JoueurClasse {
  rang: number;
  id: string;
  prenom: string;
  couleur: string;
  xp: number;
  moi: boolean;
}

const XP_DEMO: Record<string, number> = { armand: 1480, mathilde: 910, clement: 520, clara: 240 };

/** Les joueurs fictifs et vous, classés par points. À égalité, la personne déjà classée passe avant vous. */
export function classementJoueursDemo(xp: number): JoueurClasse[] {
  const xpMoi = Number.isFinite(xp) && xp > 0 ? Math.floor(xp) : 0;
  const autres = PROFILS_DEMO.map((p) => ({ id: p.id, prenom: p.prenom, couleur: p.couleur, xp: XP_DEMO[p.id] ?? 0, moi: false }));
  const moi = { id: 'moi', prenom: 'Vous', couleur: '#171513', xp: xpMoi, moi: true };
  return [...autres, moi]
    .map((j, i) => ({ j, i }))
    .sort((a, b) => b.j.xp - a.j.xp || a.i - b.i)
    .map(({ j }, k) => ({ rang: k + 1, ...j }));
}

/** « 12345 » -> « 12 345 » (espace insécable fine), sans dépendre de Intl. */
export function espacerMilliers(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const s = String(Math.trunc(Math.abs(n)));
  const g = s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return n < 0 && Math.trunc(n) !== 0 ? `-${g}` : g;
}
