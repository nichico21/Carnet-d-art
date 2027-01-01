import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Auteur } from '../../publications/publications';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { Avatar } from '../oeuvre/Avatar';

/** Au-dessus de la photo : la photo de profil, le nom et le lieu. */
export function EntetePublication({ auteur, lieu }: { auteur: Auteur; lieu?: string }) {
  return (
    <View style={styles.ligne}>
      <Avatar uri={auteur.photo} nom={auteur.nom} taille={36} />
      <View style={styles.textes}>
        <Text style={styles.nom} numberOfLines={1}>
          {auteur.nom}
        </Text>
        {lieu ? (
          <Text style={styles.lieu} numberOfLines={1}>
            {lieu}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
  textes: { flex: 1 },
  nom: { fontFamily: fonts.uiSemiBold, fontSize: 14, lineHeight: 18, color: colors.textPrimary },
  lieu: { fontFamily: fonts.ui, fontSize: 12, lineHeight: 16, color: colors.textSecondary },
});
