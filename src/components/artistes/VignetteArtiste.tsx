import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { libelleDates } from '../../artistes/artistes';
import { Artiste } from '../../types/artiste';
import { Artwork } from '../../types/artwork';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { DegradeSombre } from './DegradeSombre';
import { PortraitArtiste } from './PortraitArtiste';

export const COLONNES_ARTISTES = 3;
/** Marge de chaque côté de la grille et espace entre deux vignettes, en points. */
export const MARGE_ARTISTES = 10;
export const ECART_ARTISTES = 5;
/** Hauteur d'une vignette par rapport à sa largeur. */
const PROPORTION = 156 / 118;
/** Largeur demandée pour les portraits : les fiches les ont en 1200, bien trop pour une vignette. */
const LARGEUR_PORTRAIT = 500;

/** Vignette d'un artiste : son portrait (à défaut, une de ses œuvres), avec son nom et ses dates en bas. */
export function VignetteArtiste({ artiste, oeuvre, largeur, onPress }: { artiste: Artiste; oeuvre?: Artwork; largeur: number; onPress: () => void }) {
  const dates = libelleDates(artiste);
  const hauteur = Math.round(largeur * PROPORTION);
  return (
    <Pressable style={[styles.vignette, { width: largeur, height: hauteur }]} onPress={onPress} accessibilityRole="button">
      <PortraitArtiste nom={artiste.nom} imageUrl={artiste.imageUrl?.replace(/([?&]width=)\d+/, `$1${LARGEUR_PORTRAIT}`)} oeuvre={oeuvre} width={LARGEUR_PORTRAIT} />
      <DegradeSombre hauteur={Math.round(hauteur * 0.55)} />
      <View style={styles.texte}>
        <Text style={styles.nom} numberOfLines={2}>{artiste.nom}</Text>
        {dates ? <Text style={styles.dates}>{dates}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  vignette: { overflow: 'hidden', backgroundColor: colors.stone },
  texte: { position: 'absolute', left: 10, right: 10, bottom: 10 },
  nom: { fontFamily: fonts.display, fontSize: 15, lineHeight: 17, color: colors.surface },
  dates: { fontFamily: fonts.ui, fontSize: 11.5, color: colors.surface, marginTop: 2 },
});
