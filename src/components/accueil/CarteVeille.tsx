import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { ContenuVeille, TYPE_VEILLE_COLORS, TYPE_VEILLE_LABELS, TypeContenuVeille } from '../../types/veille';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { SourceLogo } from '../veille/SourceLogo';

type IconeNom = React.ComponentProps<typeof Ionicons>['name'];

/** Icône affichée à la place de l'image quand le contenu n'en a pas. */
const ICONES: Record<TypeContenuVeille, IconeNom> = {
  podcast: 'mic-outline',
  documentaire: 'film-outline',
  video: 'play-circle-outline',
  article: 'newspaper-outline',
  expo: 'color-palette-outline',
};

interface Props {
  contenu: ContenuVeille;
  /** Ouvre la fiche du contenu. */
  onPress: () => void;
}

/**
 * Carte de la Veille culturelle : image, étiquette du type (de la couleur du type, comme dans Explorer) collée au bord
 * gauche de l'image, titre, et provenance avec son logo. Ouvre la fiche du contenu.
 */
export function CarteVeille({ contenu, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      style={styles.carte}
      accessibilityRole="button"
      accessibilityLabel={contenu.titre}
    >
      <View style={styles.blocImage}>
        <View style={styles.image}>
          {contenu.imageUrl ? (
            <Image source={{ uri: contenu.imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} cachePolicy="memory-disk" />
          ) : (
            <View style={styles.sansImage}>
              <Ionicons name={ICONES[contenu.type]} size={30} color={colors.textSecondary} />
            </View>
          )}
        </View>
        <View style={[styles.pastille, { backgroundColor: TYPE_VEILLE_COLORS[contenu.type] }]}>
          <Text style={styles.pastilleTexte}>{TYPE_VEILLE_LABELS[contenu.type].toUpperCase()}</Text>
        </View>
      </View>
      <Text style={styles.titre} numberOfLines={3}>
        {contenu.titre}
      </Text>
      <View style={styles.sourceLigne}>
        <SourceLogo url={contenu.url} size={12} />
        <Text style={styles.source} numberOfLines={1}>
          {contenu.source}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  carte: { width: 132 },
  blocImage: { marginBottom: 18 },
  image: { height: 98, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.stone },
  sansImage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pastille: { position: 'absolute', left: 0, bottom: -10, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  pastilleTexte: { fontFamily: fonts.uiSemiBold, fontSize: 9.5, letterSpacing: 0.8, color: '#FFFFFF' },
  titre: { fontFamily: fonts.display, fontSize: 16, lineHeight: 19, color: colors.textPrimary },
  sourceLigne: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 5 },
  source: { flex: 1, fontFamily: fonts.ui, fontSize: 12, color: colors.textSecondary },
});
