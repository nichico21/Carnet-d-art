import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SalleMusee } from '../../musee/salles';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';

/** Une salle du musée virtuel, vue depuis l'entrée : on la touche pour y entrer. */
export function CarteSalle({ salle, onPress }: { salle: SalleMusee; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.carte} accessibilityRole="button" accessibilityLabel={`Visiter : ${salle.nom}`}>
      <View style={styles.cadre}>
        <Image source={salle.image} style={styles.image} contentFit="cover" />
      </View>
      <Text style={styles.nom} numberOfLines={1}>
        {salle.nom}
      </Text>
      <Text style={styles.detail} numberOfLines={2}>
        {salle.detail}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  carte: { width: 168 },
  cadre: { width: 168, height: 224, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.stone },
  image: { width: 168, height: 224 },
  nom: { marginTop: 8, fontFamily: fonts.uiSemiBold, fontSize: 14, color: colors.textPrimary },
  detail: { marginTop: 2, fontFamily: fonts.ui, fontSize: 12, lineHeight: 16, color: colors.textSecondary },
});
