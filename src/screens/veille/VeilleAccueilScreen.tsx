import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CONTENUS_VEILLE, DERNIERS_AJOUTS } from '../../data/veille.generated';
import { ContenuVeille } from '../../types/veille';
import { BandeauVeille } from '../../components/veille/BandeauVeille';
import { ContenuDetail } from '../../components/veille/ContenuDetail';
import { GaletsRubriques } from '../../components/veille/GaletsRubriques';
import { OngletDerniersAjouts } from '../../components/veille/OngletDerniersAjouts';
import { OngletPlusConsultes } from '../../components/veille/OngletPlusConsultes';
import { useCarnet } from '../../store/CarnetContext';
import { CategorieEnregistree, compterEnregistres, compterParRubrique, selectionBandeau } from '../../veille/rubriques';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { ExploreStackParamList } from '../../navigation/ExploreStack';

const ONGLETS = ['Pour vous', 'Derniers ajouts', 'Les plus consultés'] as const;
type Onglet = (typeof ONGLETS)[number];

// Durées de la transition entre onglets (en millisecondes) : le contenu s'efface vite, puis le nouveau apparaît en glissant.
const SORTIE = 0;
const ENTREE = 230;
const GLISSEMENT = 10;
const GLISSEMENT_TRAIT = 150;

type Mesure = { x: number; largeur: number } | undefined;

export function VeilleAccueilScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<ExploreStackParamList>>();
  const { veilleEnregistres, setVeilleDerniereConsultation } = useCarnet();
  const [selectionne, setSelectionne] = useState<ContenuVeille | null>(null);

  // L'onglet choisi (qui commande le trait rouge) et l'onglet dont le contenu est affiché : ils diffèrent le temps de l'effacement.
  const [ongletActif, setOngletActif] = useState<Onglet>('Pour vous');
  const [ongletAffiche, setOngletAffiche] = useState<Onglet>('Pour vous');
  const opacite = useRef(new Animated.Value(1)).current;
  const decalage = useRef(new Animated.Value(0)).current;
  const jeton = useRef(0);

  function ouvrir(contenu: ContenuVeille) {
    setVeilleDerniereConsultation(contenu.id);
    setSelectionne(contenu);
  }

  function changerOnglet(nouveau: Onglet) {
    if (nouveau === ongletActif) return;
    const direction = ONGLETS.indexOf(nouveau) > ONGLETS.indexOf(ongletActif) ? 1 : -1;
    const ce = ++jeton.current; // un appui plus récent annule la transition en cours
    opacite.stopAnimation();
    decalage.stopAnimation();
    setOngletActif(nouveau);
    Animated.timing(opacite, { toValue: 0, duration: SORTIE, useNativeDriver: true }).start(() => {
      if (jeton.current !== ce) return;
      setOngletAffiche(nouveau);
      decalage.setValue(direction * GLISSEMENT);
      Animated.parallel([
        Animated.timing(opacite, { toValue: 1, duration: ENTREE, useNativeDriver: true }),
        Animated.timing(decalage, { toValue: 0, duration: ENTREE, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]).start();
    });
  }

  // Le trait rouge sous l'onglet actif glisse d'un onglet à l'autre (il se place sans animation la première fois).
  const [mesures, setMesures] = useState<Mesure[]>(ONGLETS.map(() => undefined));
  const gauche = useRef(new Animated.Value(0)).current;
  const largeurTrait = useRef(new Animated.Value(0)).current;
  const traitPlace = useRef(false);

  useEffect(() => {
    const m = mesures[ONGLETS.indexOf(ongletActif)];
    if (!m) return;
    if (!traitPlace.current) {
      gauche.setValue(m.x);
      largeurTrait.setValue(m.largeur);
      traitPlace.current = true;
      return;
    }
    Animated.parallel([
      Animated.timing(gauche, { toValue: m.x, duration: GLISSEMENT_TRAIT, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
      Animated.timing(largeurTrait, { toValue: m.largeur, duration: GLISSEMENT_TRAIT, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
    ]).start();
  }, [ongletActif, mesures, gauche, largeurTrait]);

  const bandeau = useMemo(() => selectionBandeau(DERNIERS_AJOUTS, 5), []);
  const rubriques = useMemo(() => compterParRubrique(CONTENUS_VEILLE), []);
  const enregistres = useMemo(() => compterEnregistres(CONTENUS_VEILLE, veilleEnregistres), [veilleEnregistres]);

  const voirEnregistres = (categorie: CategorieEnregistree) => navigation.navigate('ListeContenus', { mode: 'enregistres', categorie });

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.titre}>Veille culturelle</Text>
        <Ionicons name="notifications-outline" size={22} color={colors.textPrimary} />
      </View>

      <View style={styles.ongletsRow}>
        {ONGLETS.map((o, i) => (
          <Pressable
            key={o}
            style={styles.ongletItem}
            onPress={() => changerOnglet(o)}
            onLayout={(e: { nativeEvent: { layout: { x: number; width: number } } }) => {
              const { x, width } = e.nativeEvent.layout;
              setMesures((avant) => {
                if (avant[i]?.x === x && avant[i]?.largeur === width) return avant;
                const copie = [...avant];
                copie[i] = { x, largeur: width };
                return copie;
              });
            }}
          >
            <Text style={[styles.ongletText, o === ongletActif && styles.ongletTextActive]}>{o}</Text>
          </Pressable>
        ))}
        <Animated.View pointerEvents="none" style={[styles.trait, { left: gauche, width: largeurTrait }]} />
      </View>

      <Animated.View style={[styles.contenu, { opacity: opacite, transform: [{ translateX: decalage }] }]}>
        {ongletAffiche === 'Pour vous' ? (
          <ScrollView showsVerticalScrollIndicator={false}>
            {bandeau.length > 0 ? <BandeauVeille contenus={bandeau} onOuvrir={ouvrir} /> : null}

            <View style={styles.galets}>
              <GaletsRubriques compteurs={rubriques} onPress={(rubrique) => navigation.navigate('ListeContenus', { mode: 'rubrique', rubrique })} />
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Vos contenus enregistrés</Text>
              <View style={styles.tilesRow}>
                <Tile icon="book-outline" label="À lire" value={enregistres.aLire} onPress={() => voirEnregistres('aLire')} />
                <Tile icon="headset-outline" label="À écouter" value={enregistres.aEcouter} onPress={() => voirEnregistres('aEcouter')} />
                <Tile icon="videocam-outline" label="À regarder" value={enregistres.aRegarder} onPress={() => voirEnregistres('aRegarder')} />
              </View>
            </View>
          </ScrollView>
        ) : ongletAffiche === 'Derniers ajouts' ? (
          <OngletDerniersAjouts onOuvrir={ouvrir} />
        ) : (
          <OngletPlusConsultes onOuvrir={ouvrir} />
        )}
      </Animated.View>

      <ContenuDetail contenu={selectionne} onClose={() => setSelectionne(null)} />
    </SafeAreaView>
  );
}

function Tile({ icon, label, value, onPress }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; value: number; onPress: () => void }) {
  return (
    <Pressable style={styles.tile} onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label} : ${value}`}>
      <Ionicons name={icon} size={20} color={colors.accent} />
      <Text style={styles.tileValue}>{value}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 8 },
  titre: { fontFamily: fonts.display, fontSize: 34, color: colors.textPrimary },
  ongletsRow: { flexDirection: 'row', gap: 20, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: colors.border, marginTop: 14 },
  ongletItem: { paddingBottom: 12 },
  ongletText: { fontFamily: fonts.display, fontSize: 18, color: colors.textSecondary },
  ongletTextActive: { color: colors.accent },
  trait: { position: 'absolute', bottom: 0, height: 2, borderRadius: 1, backgroundColor: colors.accent },
  contenu: { flex: 1 },
  galets: { marginTop: 12 },
  section: { marginTop: 26, paddingHorizontal: 20 },
  sectionTitle: { fontFamily: fonts.display, fontSize: 24, color: colors.textPrimary, marginBottom: 12 },
  tilesRow: { flexDirection: 'row', gap: 10, paddingBottom: 28 },
  tile: { flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingVertical: 16, alignItems: 'center', gap: 4 },
  tileValue: { fontFamily: fonts.display, fontSize: 20, color: colors.textPrimary },
  tileLabel: { fontFamily: fonts.ui, fontSize: 11, color: colors.textSecondary },
});
