/** Les trois façons de présenter les œuvres du catalogue. */
export type AffichageOeuvres = 'grille' | 'mosaique' | 'flux';

export const AFFICHAGES: AffichageOeuvres[] = ['grille', 'mosaique', 'flux'];

export const LIBELLES_AFFICHAGE: Record<AffichageOeuvres, string> = {
  grille: 'Grille alignée',
  mosaique: 'Mosaïque',
  flux: 'Scroll',
};
