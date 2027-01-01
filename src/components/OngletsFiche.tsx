import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { fonts } from '../theme/typography';

interface Props<O extends string> {
  onglets: readonly O[];
  actif: O;
  onChange: (onglet: O) => void;
  onToucher?: () => void;
  /** Une seconde rangée, sous les volets : même forme, un peu plus petite, en bleu foncé. */
  secondaire?: boolean;
  /** Le nombre d'éléments de chaque onglet, affiché en petit à côté de son titre. */
  nombres?: Record<O, number>;
}

/** Les volets d'une fiche (œuvre, mouvement) : une rangée de titres, soulignés en rouge pour le volet ouvert ; elle défile si l'écran est trop étroit. */
export function OngletsFiche<O extends string>({ onglets, actif, onChange, onToucher, secondaire = false, nombres }: Props<O>) {
  const couleur = secondaire ? colors.bleuNuit : colors.accent;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} onTouchStart={onToucher} style={styles.defilement} contentContainerStyle={styles.rangee}>
      {onglets.map((o) => (
        <Pressable key={o} onPress={() => onChange(o)} style={styles.onglet} accessibilityRole="tab" accessibilityState={{ selected: o === actif }}>
          <Text style={[styles.texte, secondaire && styles.texteSecondaire, o === actif && { color: couleur }]}>
            {o}
            {nombres ? <Text style={styles.nombre}>{`  ${nombres[o]}`}</Text> : null}
          </Text>
          {o === actif ? <View style={[styles.trait, { backgroundColor: couleur }]} /> : null}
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
  texteSecondaire: { fontSize: 16.5 },
  nombre: { fontFamily: fonts.ui, fontSize: 12 },
  trait: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, borderRadius: 1 },
});
