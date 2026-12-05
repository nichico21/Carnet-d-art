import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ARTWORKS } from '../../data/artworks.generated';
import { oeuvresJouables } from '../../games/questions';
import { Facette, MIN_ARTISTES, MIN_OEUVRES, REGLAGES_DEFAUT, choixPour, disponibilite, resumeFamille } from '../../games/reglages';
import { useReglagesQuiAPeint } from '../../store/reglagesJeux';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { JeuxStackParamList } from '../../navigation/JeuxStack';

const FAMILLES: { id: Facette; titre: string; pluriel: string; icone: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { id: 'mouvements', titre: 'Mouvements', pluriel: 'mouvements', icone: 'color-palette-outline' },
  { id: 'epoques', titre: 'Époques', pluriel: 'époques', icone: 'hourglass-outline' },
  { id: 'musees', titre: 'Musées', pluriel: 'musées', icone: 'business-outline' },
];

/** Les réglages du jeu « Qui a peint ? », affichés avant la partie : indices sur les artistes, et restriction des œuvres. */
export function QuiAPeintReglagesScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<JeuxStackParamList>>();
  const { reglages, pret, actions } = useReglagesQuiAPeint();
  const [ouverte, setOuverte] = useState<Facette | null>(null);

  const jouables = useMemo(() => oeuvresJouables(ARTWORKS), []);
  const dispo = useMemo(() => disponibilite(jouables, reglages), [jouables, reglages]);

  const modifie = reglages.indices || reglages.mouvements.length > 0 || reglages.epoques.length > 0 || reglages.musees.length > 0;

  function basculer(f: Facette, valeur: string) {
    const liste = reglages[f];
    const suivante = liste.includes(valeur) ? liste.filter((v) => v !== valeur) : [...liste, valeur];
    void actions.definir({ ...reglages, [f]: suivante });
  }

  if (!pret) return <SafeAreaView edges={['top']} style={styles.container} />;

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Retour">
          <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitre}>Qui a peint ?</Text>
        {modifie ? (
          <Pressable onPress={() => void actions.reinitialiser()} hitSlop={8}>
            <Text style={styles.reinit}>Réinitialiser</Text>
          </Pressable>
        ) : (
          <View style={{ width: 22 }} />
        )}
      </View>

      <ScrollView contentContainerStyle={styles.contenu} showsVerticalScrollIndicator={false}>
        <Text style={styles.titre}>Réglages de la partie</Text>
        <Text style={styles.intro}>Ajustez la difficulté. Les points gagnés restent les mêmes.</Text>

        <View style={styles.carte}>
          <View style={styles.ligneIndices}>
            <View style={{ flex: 1 }}>
              <Text style={styles.carteTitre}>Afficher des indices</Text>
              <Text style={styles.carteSous}>Les dates de chaque artiste proposé, à côté de son nom.</Text>
            </View>
            <Switch value={reglages.indices} onValueChange={(v: boolean) => void actions.definir({ ...reglages, indices: v })} trackColor={{ false: colors.border, true: colors.accent }} />
          </View>
        </View>

        <Text style={styles.section}>Restreindre les œuvres</Text>
        {FAMILLES.map((fam) => {
          const choix = choixPour(jouables, reglages, fam.id);
          const estOuverte = ouverte === fam.id;
          return (
            <View key={fam.id} style={styles.carte}>
              <Pressable style={styles.ligneFamille} onPress={() => setOuverte(estOuverte ? null : fam.id)} accessibilityRole="button" accessibilityState={{ expanded: estOuverte }}>
                <Ionicons name={fam.icone} size={20} color={colors.accent} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.carteTitre}>{fam.titre}</Text>
                  <Text style={styles.carteSous} numberOfLines={1}>
                    {resumeFamille(reglages[fam.id], fam.pluriel)}
                  </Text>
                </View>
                <Ionicons name={estOuverte ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textSecondary} />
              </Pressable>
              {estOuverte ? (
                <View style={styles.puces}>
                  {choix.length === 0 ? <Text style={styles.carteSous}>Aucun choix disponible.</Text> : null}
                  {choix.map(({ valeur, nb }) => {
                    const actif = reglages[fam.id].includes(valeur);
                    return (
                      <Pressable key={valeur} onPress={() => basculer(fam.id, valeur)} style={[styles.puce, actif && styles.puceActive]} accessibilityRole="button" accessibilityState={{ selected: actif }}>
                        <Text style={[styles.puceTexte, actif && styles.puceTexteActive]}>
                          {valeur} · {nb}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>
          );
        })}
      </ScrollView>

      <View style={styles.pied}>
        {dispo.faisable ? (
          <Text style={styles.disponible}>
            {dispo.oeuvres} œuvres · {dispo.artistes} artistes disponibles
          </Text>
        ) : (
          <Text style={styles.insuffisant}>
            Pas assez d’œuvres avec cette sélection ({dispo.oeuvres} œuvres, {dispo.artistes} artistes ; il en faut au moins {MIN_OEUVRES}, de {MIN_ARTISTES} artistes différents). Élargissez-la.
          </Text>
        )}
        <Pressable
          disabled={!dispo.faisable}
          style={[styles.bouton, !dispo.faisable && styles.boutonInactif]}
          onPress={() => navigation.replace('QuiAPeint')}
          accessibilityRole="button"
          accessibilityState={{ disabled: !dispo.faisable }}
        >
          <Text style={styles.boutonTexte}>Commencer</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 8 },
  headerTitre: { fontFamily: fonts.uiSemiBold, fontSize: 14, color: colors.textPrimary },
  reinit: { fontFamily: fonts.uiMedium, fontSize: 13, color: colors.accent },
  contenu: { paddingHorizontal: 20, paddingBottom: 24 },
  titre: { fontFamily: fonts.display, fontSize: 30, color: colors.textPrimary, marginTop: 18 },
  intro: { fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, color: colors.textSecondary, marginTop: 4, marginBottom: 18 },
  section: { fontFamily: fonts.display, fontSize: 22, color: colors.textPrimary, marginTop: 22, marginBottom: 10 },
  carte: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 16, marginBottom: 10 },
  ligneIndices: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  ligneFamille: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  carteTitre: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.textPrimary },
  carteSous: { fontFamily: fonts.ui, fontSize: 12.5, lineHeight: 17, color: colors.textSecondary, marginTop: 2 },
  puces: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 14 },
  puce: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background },
  puceActive: { borderColor: colors.accent, backgroundColor: colors.stone },
  puceTexte: { fontFamily: fonts.uiMedium, fontSize: 13, color: colors.textSecondary },
  puceTexteActive: { color: colors.accent },
  pied: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 16, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.background },
  disponible: { fontFamily: fonts.uiMedium, fontSize: 12.5, color: colors.textSecondary, textAlign: 'center', marginBottom: 10 },
  insuffisant: { fontFamily: fonts.ui, fontSize: 12.5, lineHeight: 17, color: colors.negative, textAlign: 'center', marginBottom: 10 },
  bouton: { backgroundColor: colors.textPrimary, borderRadius: 28, height: 48, alignItems: 'center', justifyContent: 'center' },
  boutonInactif: { opacity: 0.35 },
  boutonTexte: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.surface },
});
