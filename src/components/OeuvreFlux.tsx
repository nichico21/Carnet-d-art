import React, { memo, useState } from 'react';
import { Modal, Pressable, StatusBar, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Artwork } from '../types/artwork';
import { ratioDimensions } from '../oeuvres/rangees';
import { colors } from '../theme/colors';
import { fonts } from '../theme/typography';
import { ArtworkCover } from './ArtworkCover';
import { ZoomableImage } from './ZoomableImage';

/** Largeur demandée pour l'image : la même que dans la fiche, qui s'ouvre ainsi avec l'image déjà chargée. */
const LARGEUR_IMAGE = 1200;
/** Une œuvre très haute ne dépasse pas cette part de l'écran, pour que son cartouche reste à portée. */
const PART_HAUTEUR_MAX = 0.65;

/** Les proportions mesurées sur les images déjà chargées : une œuvre qui revient à l'écran a tout de suite la bonne hauteur. */
const ratiosMesures = new Map<string, number>();

interface Props {
  artwork: Artwork;
  onVoirFiche: (artwork: Artwork) => void;
  onAgrandir: (artwork: Artwork) => void;
}

/** Une œuvre de l'affichage « Scroll » : l'image entière sur toute la largeur, puis son cartouche et l'accès à la fiche. */
export const OeuvreFlux = memo(function OeuvreFlux({ artwork, onVoirFiche, onAgrandir }: Props) {
  const { width, height } = useWindowDimensions();
  const [ratio, setRatio] = useState(() => ratiosMesures.get(artwork.id) ?? ratioDimensions(artwork.dimensions) ?? 1);
  const hauteur = Math.min(width / ratio, height * PART_HAUTEUR_MAX);

  return (
    <View style={styles.oeuvre}>
      <Pressable
        style={{ height: hauteur, backgroundColor: colors.stone }}
        onPress={() => artwork.imageUrl && onAgrandir(artwork)}
        accessibilityRole="button"
        accessibilityLabel={`Agrandir ${artwork.titre}`}
      >
        <ArtworkCover
          artwork={artwork}
          width={LARGEUR_IMAGE}
          contentFit="contain"
          apercu
          onRatio={(r) => {
            ratiosMesures.set(artwork.id, r);
            setRatio(r);
          }}
        />
      </Pressable>

      <View style={styles.cartouche}>
        <View style={styles.textes}>
          <Text style={styles.titre} numberOfLines={3}>{artwork.titre}</Text>
          {artwork.annee ? <Text style={styles.detail}>{artwork.annee}</Text> : null}
          <Text style={styles.artiste}>{artwork.artiste}</Text>
          {artwork.dimensions ? <Text style={styles.detail}>{artwork.dimensions}</Text> : null}
        </View>
        <Pressable
          style={styles.bouton}
          onPress={() => onVoirFiche(artwork)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Voir la fiche de ${artwork.titre}`}
        >
          <Text style={styles.boutonTexte}>Voir la fiche</Text>
          <Ionicons name="arrow-forward" size={16} color={colors.accent} />
        </Pressable>
      </View>
    </View>
  );
});

/** L'œuvre en plein écran, avec le même zoom que dans sa fiche. */
export function PleinEcranOeuvre({ artwork, onClose }: { artwork: Artwork | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const haut = Math.max(insets.top, StatusBar.currentHeight ?? 0);
  return (
    <Modal visible={artwork !== null} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <GestureHandlerRootView style={styles.pleinEcran}>
        <Pressable style={styles.fond} onPress={onClose}>
          {artwork ? <ZoomableImage uri={`${artwork.imageUrl}?width=${LARGEUR_IMAGE}`} /> : null}
          <Pressable style={[styles.fermer, { top: haut + 12 }]} onPress={onClose} accessibilityRole="button" accessibilityLabel="Fermer">
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </Pressable>
        </Pressable>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  oeuvre: { marginBottom: 26 },
  cartouche: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, paddingTop: 12 },
  textes: { flex: 1 },
  titre: { fontFamily: fonts.display, fontSize: 22, lineHeight: 25, color: colors.textPrimary },
  artiste: { marginTop: 4, fontFamily: fonts.uiMedium, fontSize: 14, lineHeight: 19, color: colors.textPrimary },
  detail: { marginTop: 2, fontFamily: fonts.ui, fontSize: 13, lineHeight: 18, color: colors.textSecondary },
  bouton: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8 },
  boutonTexte: { fontFamily: fonts.uiSemiBold, fontSize: 13.5, color: colors.accent },
  pleinEcran: { flex: 1 },
  fond: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', alignItems: 'center', justifyContent: 'center' },
  fermer: { position: 'absolute', right: 16, width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
});
