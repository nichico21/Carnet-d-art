import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';

export interface OngletProfil<Id extends string> {
  id: Id;
  libelle: string;
}

/** La barre d'onglets du profil : défile horizontalement, l'onglet actif est souligné. */
export function OngletsProfil<Id extends string>({ onglets, actif, onChoisir }: { onglets: OngletProfil<Id>[]; actif: Id; onChoisir: (id: Id) => void }) {
  return (
    <View style={styles.barre}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.contenu}>
        {onglets.map((o) => {
          const choisi = o.id === actif;
          return (
            <Pressable key={o.id} onPress={() => onChoisir(o.id)} style={styles.onglet} accessibilityRole="tab" accessibilityState={{ selected: choisi }}>
              <Text style={[styles.libelle, choisi && styles.libelleActif]}>{o.libelle}</Text>
              <View style={[styles.souligne, choisi && styles.soulignActif]} />
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  barre: { marginTop: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  contenu: { paddingHorizontal: 20, gap: 22 },
  onglet: { paddingTop: 10 },
  libelle: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.textSecondary, paddingBottom: 8 },
  libelleActif: { color: colors.textPrimary },
  souligne: { height: 2.5, borderRadius: 2, backgroundColor: 'transparent' },
  soulignActif: { backgroundColor: colors.accent },
});
