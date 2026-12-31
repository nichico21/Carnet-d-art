import React from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { fonts } from '../theme/typography';

/** Le champ de recherche du catalogue : on tape le nom d'une œuvre ou d'un artiste, la liste se réduit au fil de la frappe. */
export function RechercheOeuvres({
  valeur,
  onChange,
  autoFocus,
  invite = 'Rechercher une œuvre ou un artiste',
}: {
  valeur: string;
  onChange: (texte: string) => void;
  autoFocus?: boolean;
  /** Le texte affiché tant que le champ est vide. */
  invite?: string;
}) {
  return (
    <View style={styles.champ}>
      <Ionicons name="search" size={18} color={colors.textSecondary} />
      <TextInput
        style={styles.saisie}
        value={valeur}
        onChangeText={onChange}
        placeholder={invite}
        placeholderTextColor={colors.textSecondary}
        autoFocus={autoFocus}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        clearButtonMode="never"
        accessibilityLabel={invite}
      />
      {valeur.length > 0 ? (
        <Pressable onPress={() => onChange('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Effacer la recherche">
          <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  champ: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 10,
    paddingHorizontal: 14,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.stone,
  },
  saisie: { flex: 1, paddingVertical: 0, fontFamily: fonts.ui, fontSize: 15, color: colors.textPrimary },
});
