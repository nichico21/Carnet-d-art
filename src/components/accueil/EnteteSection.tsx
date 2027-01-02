import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';

interface Props {
  titre: string;
  /** Sans destination, « Voir tout » n'est pas affiché. */
  onVoirTout?: () => void;
  /** Le texte du lien de droite, s'il mène ailleurs qu'à une liste complète. */
  action?: string;
}

/** Titre d'une rubrique de l'accueil, avec « Voir tout → » à droite quand la rubrique mène quelque part. */
export function EnteteSection({ titre, onVoirTout, action = 'Voir tout' }: Props) {
  return (
    <View style={styles.ligne}>
      <Text style={styles.titre} numberOfLines={2}>
        {titre}
      </Text>
      {onVoirTout ? (
        <Pressable onPress={onVoirTout} hitSlop={8} style={styles.action} accessibilityRole="button">
          <Text style={styles.actionTexte}>{action}</Text>
          <Ionicons name="arrow-forward" size={14} color={colors.accent} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ligne: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, marginTop: 28, marginBottom: 14 },
  titre: { flex: 1, paddingRight: 12, fontFamily: fonts.display, fontSize: 22, lineHeight: 26, color: colors.textPrimary },
  action: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actionTexte: { fontFamily: fonts.uiSemiBold, fontSize: 13, color: colors.accent },
});
