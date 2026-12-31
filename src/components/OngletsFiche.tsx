import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { fonts } from '../theme/typography';

interface Props<O extends string> {
  onglets: readonly O[];
  actif: O;
  onChange: (onglet: O) => void;
  onToucher?: () => void;
}

/** Les volets d'une fiche (œuvre, mouvement) : une rangée de titres, soulignés en rouge pour le volet ouvert ; elle défile si l'écran est trop étroit. */
export function OngletsFiche<O extends string>({ onglets, actif, onChange, onToucher }: Props<O>) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} onTouchStart={onToucher} style={styles.defilement} contentContainerStyle={styles.rangee}>
      {onglets.map((o) => (
        <Pressable key={o} onPress={() => onChange(o)} style={styles.onglet} accessibilityRole="tab" accessibilityState={{ selected: o === actif }}>
          <Text style={[styles.texte, o === actif && styles.texteActif]}>{o}</Text>
          {o === actif ? <View style={styles.trait} /> : null}
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  defilement: { flexGrow: 0, marginTop: 13, borderBottomWidth: 1, borderBottomColor: colors.border },
  rangee: { paddingHorizontal: 20, gap: 22 },
  onglet: { paddingBottom: 10 },
  texte: { fontFamily: fonts.display, fontSize: 18, color: colors.textSecondary },
  texteActif: { color: colors.accent },
  trait: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, borderRadius: 1, backgroundColor: colors.accent },
});
