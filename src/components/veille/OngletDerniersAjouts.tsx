import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DERNIERS_AJOUTS } from '../../data/veille.generated';
import { jourISO } from '../../games/progression';
import { ContenuVeille } from '../../types/veille';
import { FILTRES_TYPE, FiltreType, PeriodeVeille, filtrerDerniersAjouts } from '../../veille/derniersAjouts';
import { RubriqueVeille, contenusDeRubrique } from '../../veille/rubriques';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { AjoutListItem } from './AjoutListItem';
import { FiltrePeriode } from './FiltrePeriode';

/**
 * Le contenu de l'onglet « Derniers ajouts » : les puces de type (Tous, Articles, Podcasts, Documentaires), le filtre de
 * date de publication, puis la liste du plus récent au plus ancien.
 */
export function OngletDerniersAjouts({ onOuvrir, rubrique }: { onOuvrir: (contenu: ContenuVeille) => void; rubrique?: RubriqueVeille }) {
  const [type, setType] = useState<FiltreType>('tous');
  const [periode, setPeriode] = useState<PeriodeVeille>('toutes');

    const base = useMemo(() => (rubrique ? contenusDeRubrique(DERNIERS_AJOUTS, rubrique) : DERNIERS_AJOUTS), [rubrique]);
  const liste = useMemo(() => filtrerDerniersAjouts(base, { type, periode, aujourdhui: jourISO() }), [base, type, periode]);

  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filtresRow}>
        {FILTRES_TYPE.map((f) => {
          const active = f.cle === type;
          return (
            <Pressable key={f.cle} style={[styles.pill, active && styles.pillActive]} onPress={() => setType(f.cle)}>
              <Text style={[styles.pillText, active && styles.pillTextActive]}>{f.libelle}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <FiltrePeriode nombre={liste.length} periode={periode} onChange={setPeriode} />

      <FlatList
        data={liste}
        keyExtractor={(c: ContenuVeille) => c.id}
        renderItem={({ item }: { item: ContenuVeille }) => <AjoutListItem contenu={item} onPress={() => onOuvrir(item)} />}
        ListEmptyComponent={
          <View style={styles.videBloc}>
            <Text style={styles.vide}>{periode === 'toutes' ? 'Aucun contenu pour ce filtre.' : 'Aucun contenu sur cette période.'}</Text>
            {periode !== 'toutes' ? (
              <Pressable onPress={() => setPeriode('toutes')} hitSlop={8}>
                <Text style={styles.lien}>Afficher toutes les dates</Text>
              </Pressable>
            ) : null}
          </View>
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  filtresRow: { marginTop: 14, paddingLeft: 20, flexGrow: 0 },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginRight: 8 },
  pillActive: { backgroundColor: colors.stone, borderColor: colors.stone },
  pillText: { fontFamily: fonts.uiMedium, fontSize: 14, color: colors.textSecondary },
  pillTextActive: { color: colors.textPrimary },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 },
  videBloc: { alignItems: 'center', gap: 10, marginTop: 40 },
  vide: { fontFamily: fonts.ui, fontSize: 13, color: colors.textSecondary, textAlign: 'center' },
  lien: { fontFamily: fonts.uiSemiBold, fontSize: 13, color: colors.accent },
});
