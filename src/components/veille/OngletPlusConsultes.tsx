import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PLUS_CONSULTES } from '../../data/veille.generated';
import { ContenuVeille } from '../../types/veille';
import { RubriqueVeille, contenusDeRubrique } from '../../veille/rubriques';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { ClassementItem } from './ClassementItem';

const PERIODES = ['Cette semaine', 'Ce mois-ci', 'Tous les temps'];

/** Le contenu de l'onglet « Les plus consultés » : les puces de période, puis le classement. */
export function OngletPlusConsultes({ onOuvrir, rubrique }: { onOuvrir: (contenu: ContenuVeille) => void; rubrique?: RubriqueVeille }) {
  const [periode, setPeriode] = useState(PERIODES[0]);
  const liste = rubrique ? contenusDeRubrique(PLUS_CONSULTES, rubrique) : PLUS_CONSULTES;

  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.periodesRow}>
        {PERIODES.map((p) => {
          const active = p === periode;
          return (
            <Pressable key={p} style={[styles.pill, active && styles.pillActive]} onPress={() => setPeriode(p)}>
              <Text style={[styles.pillText, active && styles.pillTextActive]}>{p}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                {liste.length === 0 ? <Text style={styles.vide}>Aucun contenu dans cette rubrique pour l'instant.</Text> : null}
        {liste.map((c, i) => (
          <ClassementItem key={c.id} contenu={c} rang={i + 1} onPress={() => onOuvrir(c)} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  periodesRow: { marginTop: 14, paddingLeft: 20, flexGrow: 0 },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginRight: 8 },
  pillActive: { backgroundColor: colors.stone, borderColor: colors.stone },
  pillText: { fontFamily: fonts.uiMedium, fontSize: 14, color: colors.textSecondary },
  pillTextActive: { color: colors.textPrimary },
    content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 24 },
  vide: { fontFamily: fonts.ui, fontSize: 15, lineHeight: 22, color: colors.textSecondary },
});
