import React, { useMemo } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { Artwork } from '../types/artwork';
import { Rangee, construireRangees } from '../oeuvres/rangees';
import { ArtworkCover } from './ArtworkCover';

export type { Rangee };

/** Écart entre les œuvres de la grille, en points. */
export const ECART_GRILLE = 3;
/** Marge de chaque côté de la liste, en points : elle sert à calculer la largeur disponible pour les rangées. */
export const MARGE_LISTE = 10;
/** Hauteur visée pour une rangée, en points : plus elle est petite, plus il y a d'œuvres par rangée (150 = dense, 190 = aéré). */
export const HAUTEUR_RANGEE = 160;

/** Les rangées de la grille pour une liste d'œuvres, calculées d'après la largeur de l'écran. */
export function useRangees(oeuvres: readonly Artwork[]): Rangee[] {
  const { width } = useWindowDimensions();
  return useMemo(
    () => construireRangees(oeuvres, { largeur: width - 2 * MARGE_LISTE, ecart: ECART_GRILLE, hauteurCible: HAUTEUR_RANGEE }),
    [oeuvres, width],
  );
}

/** Une rangée de la grille du catalogue : des œuvres de même hauteur, chacune dans ses proportions réelles. */
export function RangeeOeuvres({ rangee, ecart, onPressItem }: { rangee: Rangee; ecart: number; onPressItem: (artwork: Artwork) => void }) {
  return (
    <View style={{ flexDirection: 'row', height: rangee.hauteur, marginBottom: ecart, gap: ecart }}>
      {rangee.cases.map(({ artwork, largeur }) => (
        <Pressable key={artwork.id} onPress={() => onPressItem(artwork)} style={{ width: largeur, height: rangee.hauteur, overflow: 'hidden' }}>
          <ArtworkCover artwork={artwork} />
        </Pressable>
      ))}
    </View>
  );
}
