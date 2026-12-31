import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Artwork } from '../types/artwork';
import { BlocMosaique, construireMosaique } from '../oeuvres/mosaique';
import { colors } from '../theme/colors';
import { ArtworkCover } from './ArtworkCover';
import { MARGE_LISTE } from './RangeeOeuvres';

/** Écart entre les œuvres de la mosaïque, en points. */
export const ECART_MOSAIQUE = 5;

/** Les blocs de la mosaïque, calculés d'après la largeur de l'écran (rien n'est calculé tant qu'elle n'est pas affichée). */
export function useMosaique(oeuvres: readonly Artwork[], active: boolean): BlocMosaique[] {
  const { width } = useWindowDimensions();
  return useMemo(
    () => (active ? construireMosaique(oeuvres, { largeur: width - 2 * MARGE_LISTE, ecart: ECART_MOSAIQUE }) : []),
    [oeuvres, width, active],
  );
}

/** Un bloc de la mosaïque : quelques œuvres de tailles différentes, chacune dans ses proportions réelles. */
export function BlocMosaiqueOeuvres({ bloc, onPressItem }: { bloc: BlocMosaique; onPressItem: (artwork: Artwork) => void }) {
  return (
    <View style={{ height: bloc.hauteur, marginBottom: ECART_MOSAIQUE }}>
      {bloc.cases.map(({ artwork, x, y, largeur, hauteur, proportionsSures }) => (
        <Pressable
          key={artwork.id}
          onPress={() => onPressItem(artwork)}
          style={[styles.case, { left: x, top: y, width: largeur, height: hauteur }]}
          accessibilityRole="button"
          accessibilityLabel={`${artwork.titre}, ${artwork.artiste}`}
        >
          <ArtworkCover artwork={artwork} contentFit={proportionsSures ? 'cover' : 'contain'} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  case: { position: 'absolute', overflow: 'hidden', backgroundColor: colors.stone },
});
