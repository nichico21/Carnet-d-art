import React from 'react';
import { Dimensions, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ArtworkCover } from '../ArtworkCover';
import { JeuDef } from '../../types/jeux';
import { Artwork } from '../../types/artwork';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';

const { width: LARGEUR_ECRAN } = Dimensions.get('window');
export const MARGE = 20;
export const ECART = 12;
export const LARGEUR_CARTE = (LARGEUR_ECRAN - MARGE * 2 - ECART) / 2;

/** La carte d'un jeu dans « Tous les jeux » (deux par ligne). */
export function CarteJeu({ jeu, cover, meilleur }: { jeu: JeuDef; cover?: Artwork; meilleur?: number }) {
  return (
    <View style={styles.carte}>
      <View style={styles.carteCover}>
        {cover ? <ArtworkCover artwork={cover} width={400} /> : <View style={{ flex: 1, backgroundColor: colors.border }} />}
        {jeu.nouveauChaqueJour && (
          <View style={styles.badgeNouveau}>
            <Text style={styles.badgeNouveauTexte}>NOUVEAU / JOUR</Text>
          </View>
        )}
        {!jeu.disponible && (
          <View style={styles.badgeBientot}>
            <Text style={styles.badgeBientotTexte}>Bientôt</Text>
          </View>
        )}
      </View>
      <View style={styles.carteCorps}>
        <Text style={styles.carteTitre} numberOfLines={2}>
          {jeu.titre}
        </Text>
        <Text style={styles.carteDesc} numberOfLines={3}>
          {jeu.description}
        </Text>
        <View style={styles.carteFooter}>
          <Ionicons name="trophy-outline" size={12} color={colors.textSecondary} />
          <Text style={styles.carteFooterTexte}>{!jeu.disponible ? 'Bientôt disponible' : meilleur ? `Meilleur score : ${meilleur}` : 'Pas encore joué'}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  carte: { width: LARGEUR_CARTE, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, overflow: 'hidden' },
  carteCover: { height: 110, overflow: 'hidden' },
  badgeNouveau: { position: 'absolute', top: 8, left: 8, backgroundColor: colors.accent, borderRadius: 10, paddingVertical: 3, paddingHorizontal: 7 },
  badgeNouveauTexte: { fontFamily: fonts.uiSemiBold, fontSize: 8.5, letterSpacing: 0.4, color: colors.surface },
  badgeBientot: { position: 'absolute', top: 8, right: 8, backgroundColor: colors.surface, borderRadius: 10, paddingVertical: 3, paddingHorizontal: 8 },
  badgeBientotTexte: { fontFamily: fonts.uiSemiBold, fontSize: 10, color: colors.textPrimary },
  carteCorps: { padding: 12, flex: 1 },
  carteTitre: { fontFamily: fonts.display, fontSize: 20, lineHeight: 22, color: colors.textPrimary },
  carteDesc: { fontFamily: fonts.ui, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary, marginTop: 4 },
  carteFooter: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 'auto', paddingTop: 10 },
  carteFooterTexte: { fontFamily: fonts.uiMedium, fontSize: 11, color: colors.textSecondary },
});
