import React, { useCallback, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ajoutsParJour, jourLocal, resumerAjouts } from '../../gouts/ajouts';
import { EntreeMusee, MuseeVirtuel } from '../musee/MuseeVirtuel';
import { Artwork } from '../../types/artwork';
import { JOURS_SEMAINE, NOMS_MOIS, grilleDuMois, isoDe } from '../../visites/calendrier';
import { dateEnToutesLettres } from '../../visites/visites';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';

const pluriel = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;

/**
 * En tête de « Mes goûts » : combien d'œuvres sont enregistrées dans le Carnet, dont combien récemment,
 * avec un accès au détail jour par jour dans un calendrier.
 */
export function ResumeCarnet({ oeuvres, datesAjout, onOuvrirOeuvre }: { oeuvres: readonly Artwork[]; datesAjout: Readonly<Record<string, number>>; onOuvrirOeuvre: (o: Artwork) => void }) {
  const [detail, setDetail] = useState(false);
  const [musee, setMusee] = useState<EntreeMusee | null>(null);
  const fermerMusee = useCallback(() => setMusee(null), []);
  const ids = useMemo(() => oeuvres.map((o) => o.id), [oeuvres]);
  const r = useMemo(() => resumerAjouts(ids, datesAjout), [ids, datesAjout]);

  return (
    <View style={styles.conteneur}>
            <Text style={styles.titre}>
        {pluriel(r.total, 'œuvre enregistrée', 'œuvres enregistrées')} dans ton Carnet{r.total > 0 ? ', dont' : ''}
      </Text>
      {r.total > 0 ? (
        <View style={styles.puces}>
          <Text style={styles.detail}>• {r.sur7} au cours des 7 derniers jours</Text>
          <Text style={styles.detail}>• {r.sur30} au cours des 30 derniers jours</Text>
        </View>
      ) : null}
      {r.total > 0 ? (
        <Pressable style={styles.lien} onPress={() => setDetail(true)} accessibilityRole="button" accessibilityLabel="Voir le détail jour par jour">
          <Ionicons name="calendar-outline" size={16} color={colors.accent} />
          <Text style={styles.lienTexte}>Voir le détail</Text>
        </Pressable>
      ) : null}
      <Pressable style={[styles.lien, styles.lienMusee]} onPress={() => setMusee({})} accessibilityRole="button" accessibilityLabel="Ouvrir mon musée virtuel">
        <Ionicons name="business-outline" size={16} color={colors.accent} />
        <Text style={styles.lienTexte}>Mon musée</Text>
      </Pressable>
      <MuseeVirtuel entree={musee} onFermer={fermerMusee} />
      <DetailCalendrier visible={detail} oeuvres={oeuvres} datesAjout={datesAjout} sansDate={r.sansDate} onFermer={() => setDetail(false)} onOuvrirOeuvre={onOuvrirOeuvre} />
    </View>
  );
}

function DetailCalendrier({ visible, oeuvres, datesAjout, sansDate, onFermer, onOuvrirOeuvre }: { visible: boolean; oeuvres: readonly Artwork[]; datesAjout: Readonly<Record<string, number>>; sansDate: number; onFermer: () => void; onOuvrirOeuvre: (o: Artwork) => void }) {
  const insets = useSafeAreaInsets();
  const haut = Math.max(insets.top, StatusBar.currentHeight ?? 0);
  const aujourdhui = jourLocal(new Date());
  const [vue, setVue] = useState(() => ({ annee: Number(aujourdhui.slice(0, 4)), mois: Number(aujourdhui.slice(5, 7)) }));
  const [choisi, setChoisi] = useState<string | null>(null);
  const parJour = useMemo(() => ajoutsParJour(oeuvres.map((o) => o.id), datesAjout), [oeuvres, datesAjout]);
  const parId = useMemo(() => new Map(oeuvres.map((o) => [o.id, o])), [oeuvres]);
  const semaines = useMemo(() => grilleDuMois(vue.annee, vue.mois), [vue]);

  const prefixe = `${String(vue.annee).padStart(4, '0')}-${String(vue.mois).padStart(2, '0')}-`;
  const totalDuMois = Object.entries(parJour).reduce((s, [jour, liste]) => (jour.startsWith(prefixe) ? s + liste.length : s), 0);
  const deplacer = (delta: number) => {
    setChoisi(null);
    setVue((v) => {
      const index = v.annee * 12 + (v.mois - 1) + delta;
      return { annee: Math.floor(index / 12), mois: (index % 12) + 1 };
    });
  };
  const duJour = choisi ? (parJour[choisi] ?? []).map((id) => parId.get(id)).filter((o): o is Artwork => !!o) : [];

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onFermer} statusBarTranslucent>
      <View style={styles.fond}>
        <View style={[styles.entete, { paddingTop: haut + 10 }]}>
          <Pressable onPress={onFermer} hitSlop={10} style={styles.bouton} accessibilityRole="button" accessibilityLabel="Fermer">
            <Ionicons name="chevron-down" size={24} color={colors.textPrimary} />
          </Pressable>
          <Text style={styles.enteteTitre}>Œuvres enregistrées, jour par jour</Text>
        </View>

        <ScrollView contentContainerStyle={styles.contenu} showsVerticalScrollIndicator={false}>
          <View style={styles.navigation}>
            <Pressable onPress={() => deplacer(-1)} hitSlop={10} style={styles.bouton} accessibilityRole="button" accessibilityLabel="Mois précédent">
              <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
            </Pressable>
            <Text style={styles.mois}>
              {NOMS_MOIS[vue.mois - 1]} {vue.annee}
            </Text>
            <Pressable onPress={() => deplacer(1)} hitSlop={10} style={styles.bouton} accessibilityRole="button" accessibilityLabel="Mois suivant">
              <Ionicons name="chevron-forward" size={20} color={colors.textPrimary} />
            </Pressable>
          </View>

          <View style={styles.semaine}>
            {JOURS_SEMAINE.map((j, i) => (
              <Text key={i} style={styles.jourSemaine}>
                {j}
              </Text>
            ))}
          </View>
          {semaines.map((s, i) => (
            <View key={i} style={styles.semaine}>
              {s.map((jour, k) => {
                if (jour === null) return <View key={k} style={styles.case} />;
                const iso = isoDe(vue.annee, vue.mois, jour);
                const n = parJour[iso]?.length ?? 0;
                const actif = choisi === iso;
                return (
                  <Pressable key={k} style={styles.case} onPress={() => n > 0 && setChoisi(actif ? null : iso)} disabled={n === 0} accessibilityRole="button" accessibilityLabel={n > 0 ? `${jour} : ${pluriel(n, 'œuvre enregistrée', 'œuvres enregistrées')}` : `${jour}`}>
                    <View style={[styles.pastille, n > 0 && styles.pastilleAjouts, actif && styles.pastilleChoisie, iso === aujourdhui && n === 0 && styles.pastilleAujourdhui]}>
                      <Text style={[styles.numero, n > 0 && styles.numeroAjouts]}>{jour}</Text>
                    </View>
                    {n > 0 ? (
                      <View style={styles.compteur}>
                        <Text style={styles.compteurTexte}>{n}</Text>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          ))}

          <Text style={styles.totalMois}>{totalDuMois === 0 ? 'Aucune œuvre enregistrée ce mois-ci' : `${pluriel(totalDuMois, 'œuvre enregistrée', 'œuvres enregistrées')} en ${NOMS_MOIS[vue.mois - 1].toLowerCase()}`}</Text>

          {choisi ? (
            <View style={styles.listeJour}>
              <Text style={styles.listeTitre}>{dateEnToutesLettres(choisi)}</Text>
              {duJour.map((o) => (
                <Pressable key={o.id} style={styles.ligne} onPress={() => onOuvrirOeuvre(o)} accessibilityRole="button" accessibilityLabel={o.titre}>
                  <View style={styles.ligneTextes}>
                    <Text style={styles.ligneTitre} numberOfLines={2}>
                      {o.titre}
                    </Text>
                    <Text style={styles.ligneMeta} numberOfLines={1}>
                      {o.artiste}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
                </Pressable>
              ))}
            </View>
          ) : null}

          {sansDate > 0 ? <Text style={styles.note}>{pluriel(sansDate, 'œuvre a été enregistrée', 'œuvres ont été enregistrées')} avant que les dates d'ajout soient conservées : {sansDate > 1 ? 'elles n\'apparaissent' : 'elle n\'apparaît'} pas dans le calendrier.</Text> : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  conteneur: { paddingHorizontal: 20, marginBottom: 22 },
  titre: { fontFamily: fonts.display, fontSize: 24, lineHeight: 28, color: colors.textPrimary },
    puces: { marginTop: 6, gap: 2 },
  detail: { fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  lien: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 10, paddingVertical: 6 },
  lienMusee: { marginTop: 2 },
  lienTexte: { fontFamily: fonts.uiSemiBold, fontSize: 14, color: colors.accent },

  fond: { flex: 1, backgroundColor: colors.background },
  entete: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  enteteTitre: { flex: 1, fontFamily: fonts.uiSemiBold, fontSize: 17, color: colors.textPrimary },
  bouton: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  contenu: { padding: 20, paddingBottom: 60 },
  navigation: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  mois: { fontFamily: fonts.display, fontSize: 22, color: colors.textPrimary },
  semaine: { flexDirection: 'row' },
  jourSemaine: { flex: 1, textAlign: 'center', paddingBottom: 6, fontFamily: fonts.uiMedium, fontSize: 12, color: colors.textSecondary },
  case: { flex: 1, height: 52, alignItems: 'center', justifyContent: 'center' },
  pastille: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  pastilleAjouts: { backgroundColor: colors.accentSoft },
  pastilleChoisie: { backgroundColor: colors.accent },
  pastilleAujourdhui: { borderWidth: 1, borderColor: colors.accent },
  numero: { fontFamily: fonts.ui, fontSize: 15, color: colors.textSecondary },
  numeroAjouts: { fontFamily: fonts.uiSemiBold, color: colors.textPrimary },
  compteur: { position: 'absolute', top: 2, right: 2, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  compteurTexte: { fontFamily: fonts.uiSemiBold, fontSize: 11, color: '#FFFFFF' },
  totalMois: { marginTop: 14, fontFamily: fonts.uiMedium, fontSize: 14, color: colors.textPrimary },
  listeJour: { marginTop: 18, gap: 4 },
  listeTitre: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.textPrimary, marginBottom: 6 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  ligneTextes: { flex: 1 },
  ligneTitre: { fontFamily: fonts.uiSemiBold, fontSize: 14, lineHeight: 18, color: colors.textPrimary },
  ligneMeta: { marginTop: 1, fontFamily: fonts.ui, fontSize: 13, color: colors.textSecondary },
  note: { marginTop: 22, fontFamily: fonts.ui, fontSize: 12, lineHeight: 17, color: colors.textSecondary },
});
