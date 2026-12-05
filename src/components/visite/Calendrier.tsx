import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { JOURS_SEMAINE, NOMS_MOIS, anneesProposees, decomposer, grilleDuMois, isoDe } from '../../visites/calendrier';
import { aujourdhuiISO } from '../../visites/visites';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';

/** Un calendrier mensuel : deux menus déroulants (mois, année) au-dessus de la grille ; toucher un jour le choisit. */
export function Calendrier({ valeur, onChoisir }: { valeur: string; onChoisir: (iso: string) => void }) {
  const aujourdhui = aujourdhuiISO();
  const auj = decomposer(aujourdhui) ?? { annee: 2026, mois: 1, jour: 1 };
  const choisi = decomposer(valeur);
  const [vue, setVue] = useState({ annee: choisi?.annee ?? auj.annee, mois: choisi?.mois ?? auj.mois });
  const [menu, setMenu] = useState<'mois' | 'annee' | null>(null);
  const annees = useMemo(() => anneesProposees(aujourdhui), [aujourdhui]);
  const semaines = useMemo(() => grilleDuMois(vue.annee, vue.mois), [vue]);
  // une année déjà choisie mais hors de la liste (très ancienne) reste proposée
  const listeAnnees = annees.includes(vue.annee) ? annees : [...annees, vue.annee].sort((a, b) => b - a);

  const basculer = (m: 'mois' | 'annee') => setMenu((actuel) => (actuel === m ? null : m));

  return (
    <View>
      <View style={styles.menus}>
        <Pressable style={[styles.menu, styles.menuMois]} onPress={() => basculer('mois')} accessibilityRole="button" accessibilityLabel={`Mois : ${NOMS_MOIS[vue.mois - 1]}`}>
          <Text style={styles.menuTexte}>{NOMS_MOIS[vue.mois - 1]}</Text>
          <Ionicons name={menu === 'mois' ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textSecondary} />
        </Pressable>
        <Pressable style={[styles.menu, styles.menuAnnee]} onPress={() => basculer('annee')} accessibilityRole="button" accessibilityLabel={`Année : ${vue.annee}`}>
          <Text style={styles.menuTexte}>{vue.annee}</Text>
          <Ionicons name={menu === 'annee' ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textSecondary} />
        </Pressable>
      </View>

      {menu === 'mois' ? (
        <ScrollView style={styles.liste} nestedScrollEnabled showsVerticalScrollIndicator>
          {NOMS_MOIS.map((nom, i) => (
            <Pressable
              key={nom}
              style={[styles.option, i + 1 === vue.mois ? styles.optionActive : null]}
              onPress={() => {
                setVue((v) => ({ ...v, mois: i + 1 }));
                setMenu(null);
              }}
              accessibilityRole="button"
            >
              <Text style={[styles.optionTexte, i + 1 === vue.mois ? styles.optionTexteActive : null]}>{nom}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      {menu === 'annee' ? (
        <ScrollView style={styles.liste} nestedScrollEnabled showsVerticalScrollIndicator>
          {listeAnnees.map((a) => (
            <Pressable
              key={a}
              style={[styles.option, a === vue.annee ? styles.optionActive : null]}
              onPress={() => {
                setVue((v) => ({ ...v, annee: a }));
                setMenu(null);
              }}
              accessibilityRole="button"
            >
              <Text style={[styles.optionTexte, a === vue.annee ? styles.optionTexteActive : null]}>{a}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      <View style={styles.semaine}>
        {JOURS_SEMAINE.map((j, i) => (
          <View key={i} style={styles.case}>
            <Text style={styles.jourSemaine}>{j}</Text>
          </View>
        ))}
      </View>
      {semaines.map((semaine, s) => (
        <View key={s} style={styles.semaine}>
          {semaine.map((jour, c) => {
            if (jour === null) return <View key={c} style={styles.case} />;
            const iso = isoDe(vue.annee, vue.mois, jour);
            const selectionne = iso === valeur;
            const estAujourdhui = iso === aujourdhui;
            return (
              <Pressable key={c} style={styles.case} onPress={() => onChoisir(iso)} accessibilityRole="button" accessibilityState={{ selected: selectionne }} accessibilityLabel={`${jour} ${NOMS_MOIS[vue.mois - 1]} ${vue.annee}`}>
                <View style={[styles.jour, estAujourdhui ? styles.jourAujourdhui : null, selectionne ? styles.jourSelectionne : null]}>
                  <Text style={[styles.jourTexte, selectionne ? styles.jourTexteSelectionne : null]}>{jour}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  menus: { flexDirection: 'row', gap: 10 },
  menu: { height: 44, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  menuMois: { flex: 3 },
  menuAnnee: { flex: 2 },
  menuTexte: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.textPrimary },
  liste: { marginTop: 8, maxHeight: 210, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  option: { height: 42, paddingHorizontal: 14, justifyContent: 'center' },
  optionActive: { backgroundColor: colors.stone },
  optionTexte: { fontFamily: fonts.ui, fontSize: 15, color: colors.textPrimary },
  optionTexteActive: { fontFamily: fonts.uiSemiBold, color: colors.accent },
  semaine: { flexDirection: 'row', marginTop: 4 },
  case: { width: '14.2857%', height: 42, alignItems: 'center', justifyContent: 'center' },
  jourSemaine: { fontFamily: fonts.uiSemiBold, fontSize: 12, color: colors.textSecondary },
  jour: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'transparent' },
  jourAujourdhui: { borderColor: colors.accent },
  jourSelectionne: { backgroundColor: colors.accent, borderColor: colors.accent },
  jourTexte: { fontFamily: fonts.ui, fontSize: 15, color: colors.textPrimary },
  jourTexteSelectionne: { fontFamily: fonts.uiSemiBold, color: '#FFFFFF' },
});
