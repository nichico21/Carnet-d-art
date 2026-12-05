import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formaterPeriode } from '../../expositions/dates';
import { Exposition } from '../../types/exposition';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { ExpositionImage } from '../ExpositionImage';

interface Props {
  exposition: Exposition;
  onPress: () => void;
  /** Petit libellé au-dessus du titre (par défaut « EXPOSITION »). */
  etiquette?: string;
}

/** « Les expos à ne pas rater » : l'image à gauche, le titre, le lieu et les dates à droite, un bouton fléché sombre. */
export function ExpoMiseEnAvant({ exposition, onPress, etiquette = 'EXPOSITION' }: Props) {
  return (
    <Pressable onPress={onPress} style={styles.carte} accessibilityRole="button" accessibilityLabel={exposition.titre}>
      <View style={styles.image}>
        <ExpositionImage imageUrl={exposition.imageUrl} />
      </View>
      <View style={styles.corps}>
        <Text style={styles.etiquette}>{etiquette}</Text>
        <Text style={styles.titre} numberOfLines={2}>
          {exposition.titre}
        </Text>
        {exposition.sousTitre ? (
          <Text style={styles.sousTitre} numberOfLines={2}>
            {exposition.sousTitre}
          </Text>
        ) : null}
        <Text style={styles.lieu} numberOfLines={1}>
          {exposition.lieu}
        </Text>
        <Text style={styles.dates} numberOfLines={2}>
          {formaterPeriode(exposition.dateDebut, exposition.dateFin, true)}
        </Text>
      </View>
      <View style={styles.fleche}>
        <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  carte: { flexDirection: 'row', minHeight: 156, marginHorizontal: 20, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  image: { width: '42%', backgroundColor: colors.stone },
  corps: { flex: 1, paddingVertical: 14, paddingLeft: 14, paddingRight: 14 },
  etiquette: { fontFamily: fonts.uiSemiBold, fontSize: 10.5, letterSpacing: 1.4, color: colors.textSecondary },
  titre: { marginTop: 4, fontFamily: fonts.display, fontSize: 26, lineHeight: 28, color: colors.textPrimary },
  sousTitre: { marginTop: 2, fontFamily: fonts.displayRegular, fontSize: 17, lineHeight: 20, color: colors.textPrimary },
  lieu: { marginTop: 10, fontFamily: fonts.ui, fontSize: 12.5, color: colors.textSecondary },
  dates: { marginTop: 2, paddingRight: 44, fontFamily: fonts.ui, fontSize: 12, lineHeight: 16, color: colors.textSecondary },
  fleche: { position: 'absolute', right: 12, bottom: 14, width: 36, height: 36, borderRadius: 18, backgroundColor: colors.textPrimary, alignItems: 'center', justifyContent: 'center' },
});
