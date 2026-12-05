import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Artwork } from '../../types/artwork';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { ArtworkCover } from '../ArtworkCover';

interface Props {
  oeuvre: Artwork;
  onPress: () => void;
}

/** Vignette carrée d'une œuvre (rubrique « Découvrez de nouveaux horizons ») : l'image, un bouton fléché, le titre, l'artiste et l'année. */
export function CarteOeuvre({ oeuvre, onPress }: Props) {
  const sousTitre = `${oeuvre.artiste}${oeuvre.annee ? `, ${oeuvre.annee}` : ''}`;
  return (
    <Pressable onPress={onPress} style={styles.carte} accessibilityRole="button" accessibilityLabel={oeuvre.titre}>
      <View style={styles.image}>
        <ArtworkCover artwork={oeuvre} width={500} />
        <View style={styles.fleche}>
          <Ionicons name="chevron-forward" size={16} color={colors.textPrimary} />
        </View>
      </View>
      <Text style={styles.titre} numberOfLines={1}>
        {oeuvre.titre}
      </Text>
      <Text style={styles.sousTitre} numberOfLines={2}>
        {sousTitre}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  carte: { width: 124 },
  image: { width: 124, height: 124, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.stone },
  fleche: { position: 'absolute', right: 8, bottom: 8, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' },
  titre: { marginTop: 8, fontFamily: fonts.uiSemiBold, fontSize: 14, color: colors.textPrimary },
  sousTitre: { marginTop: 2, fontFamily: fonts.ui, fontSize: 12, lineHeight: 16, color: colors.textSecondary },
});
