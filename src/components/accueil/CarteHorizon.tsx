import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { nomCourt } from '../../accueil/accueil';
import { libelleDates } from '../../artistes/artistes';
import { Artiste } from '../../types/artiste';
import { Artwork } from '../../types/artwork';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { PortraitArtiste } from '../artistes/PortraitArtiste';

interface Props {
  artiste: Artiste;
  /** Une œuvre de l'artiste, qui illustre la carte quand il n'a pas de portrait. */
  oeuvre?: Artwork;
  onPress: () => void;
}

/** Carte de « Découvrez de nouveaux horizons » : portrait, bouton fléché, nom court, accroche (ou dates). */
export function CarteHorizon({ artiste, oeuvre, onPress }: Props) {
  const sousTitre = artiste.accroche || libelleDates(artiste);
  return (
    <Pressable onPress={onPress} style={styles.carte} accessibilityRole="button" accessibilityLabel={artiste.nom}>
      <View style={styles.image}>
        <PortraitArtiste nom={artiste.nom} imageUrl={artiste.imageUrl} oeuvre={oeuvre} width={500} />
        <View style={styles.fleche}>
          <Ionicons name="chevron-forward" size={16} color={colors.textPrimary} />
        </View>
      </View>
      <Text style={styles.nom} numberOfLines={1}>
        {nomCourt(artiste.nom)}
      </Text>
      <Text style={styles.sousTitre} numberOfLines={2}>
        {sousTitre}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  carte: { width: 108 },
  image: { height: 116, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.stone },
  fleche: { position: 'absolute', right: 8, bottom: 8, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' },
  nom: { marginTop: 8, fontFamily: fonts.uiSemiBold, fontSize: 14, color: colors.textPrimary },
  sousTitre: { marginTop: 2, fontFamily: fonts.ui, fontSize: 12, lineHeight: 16, color: colors.textSecondary },
});
