import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ARTWORKS } from '../../data/artworks.generated';
import { JEUX } from '../../data/jeux';
import { JeuDef } from '../../types/jeux';
import { Artwork } from '../../types/artwork';
import { useCarnet } from '../../store/CarnetContext';
import { jourISO, niveauDepuisXp, serieAffichee, titreNiveau } from '../../games/progression';
import { classementJeuxDemo, classementJoueursDemo, selectionBandeau } from '../../games/vitrine';
import { BandeauJeux } from '../../components/jeux/BandeauJeux';
import { CarteJeu, ECART, MARGE } from '../../components/jeux/CarteJeu';
import { Classements, PlusJoues } from '../../components/jeux/OngletsJeuxVitrine';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { JeuxStackParamList } from '../../navigation/JeuxStack';

const ONGLETS = ['À la Une', 'Les plus joués', 'Classements'] as const;
type Onglet = (typeof ONGLETS)[number];

// Mêmes durées de transition que la Veille culturelle (millisecondes).
const SORTIE = 0;
const ENTREE = 230;
const GLISSEMENT = 10;
const GLISSEMENT_TRAIT = 150;

const NB_PANNEAUX = 4;

type Mesure = { x: number; largeur: number } | undefined;

// Un jeu est navigable une fois construit : id du jeu -> écran du JeuxStack.
const ECRAN_PAR_JEU: Partial<Record<string, keyof JeuxStackParamList>> = {
    'qui-a-peint': 'QuiAPeintReglages',
  'ordre': 'Ordre',
};

export function JeuxAccueilScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<JeuxStackParamList>>();
  const { jeux } = useCarnet();

  const serie = serieAffichee(jeux.serie, jeux.dernierJourJoue, jourISO());
  const { niveau, xpDansNiveau, xpPourSuivant } = niveauDepuisXp(jeux.xp);

  // Onglets : même transition et même trait rouge glissant que la Veille culturelle.
  const [ongletActif, setOngletActif] = useState<Onglet>('À la Une');
  const [ongletAffiche, setOngletAffiche] = useState<Onglet>('À la Une');
  const opacite = useRef(new Animated.Value(1)).current;
  const decalage = useRef(new Animated.Value(0)).current;
  const jeton = useRef(0);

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

  // Une œuvre pour illustrer chaque jeu (choix stable : mêmes œuvres à chaque ouverture).
  const couvertures = useMemo(() => {
    const eligibles = ARTWORKS.filter((a) => a.imageUrl && !a.contenuSensible).sort((x, y) => x.id.localeCompare(y.id));
    const res: Record<string, Artwork | undefined> = {};
    if (eligibles.length === 0) return res;
    JEUX.forEach((jeu, i) => {
      res[jeu.id] = eligibles[Math.floor((i * eligibles.length) / JEUX.length)];
    });
    return res;
  }, []);

  const panneaux = useMemo(() => selectionBandeau(JEUX, NB_PANNEAUX), []);
  const classementJeux = useMemo(() => classementJeuxDemo(JEUX), []);
  const joueurs = useMemo(() => classementJoueursDemo(jeux.xp), [jeux.xp]);

  function ouvrir(jeu: JeuDef) {
    const ecran = ECRAN_PAR_JEU[jeu.id];
    if (jeu.disponible && ecran) navigation.navigate(ecran);
  }

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.titre}>Jeux</Text>
        <View style={styles.pillNiveau}>
          <Ionicons name="flame-outline" size={16} color={colors.accent} />
          <Text style={styles.pillTexte}>{serie}</Text>
          <Ionicons name="trophy-outline" size={16} color={colors.accent} style={{ marginLeft: 8 }} />
          <Text style={styles.pillTexte}>{jeux.xp}</Text>
        </View>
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
        {ongletAffiche === 'À la Une' ? (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
            {panneaux.length > 0 ? <BandeauJeux jeux={panneaux} couvertures={couvertures} onJouer={ouvrir} /> : null}

            <View style={styles.section}>
              <Text style={styles.sectionTitre}>Tous les jeux</Text>
              <View style={styles.grille}>
                {JEUX.map((jeu) =>
                  jeu.disponible ? (
                    <Pressable key={jeu.id} onPress={() => ouvrir(jeu)}>
                      <CarteJeu jeu={jeu} cover={couvertures[jeu.id]} meilleur={jeux.meilleursScores[jeu.id]} />
                    </Pressable>
                  ) : (
                    <CarteJeu key={jeu.id} jeu={jeu} cover={couvertures[jeu.id]} meilleur={jeux.meilleursScores[jeu.id]} />
                  ),
                )}
              </View>
            </View>
          </ScrollView>
        ) : ongletAffiche === 'Les plus joués' ? (
          <ScrollView showsVerticalScrollIndicator={false}>
            <PlusJoues lignes={classementJeux} couvertures={couvertures} meilleursScores={jeux.meilleursScores} onJouer={ouvrir} />
          </ScrollView>
        ) : (
          <ScrollView showsVerticalScrollIndicator={false}>
            <Classements
              progression={{ niveau, titre: titreNiveau(niveau), xpDansNiveau, xpPourSuivant, parties: jeux.parties, serie, jeuxDifferents: Object.keys(jeux.meilleursScores).length }}
              joueurs={joueurs}
              scores={JEUX.filter((j) => j.disponible).map((j) => ({ id: j.id, titre: j.titre, meilleur: jeux.meilleursScores[j.id] }))}
            />
          </ScrollView>
        )}
      </Animated.View>
    </SafeAreaView>
  );
}

function Puce({ libelle, actif, onPress }: { libelle: string; actif: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.puce, actif && styles.puceActive]} accessibilityRole="button" accessibilityState={{ selected: actif }}>
      <Text style={[styles.puceTexte, actif && styles.puceTexteActive]}>{libelle}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 8 },
  titre: { fontFamily: fonts.display, fontSize: 34, color: colors.textPrimary },
  pillNiveau: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12 },
  pillTexte: { fontFamily: fonts.uiSemiBold, fontSize: 13, color: colors.textPrimary },
  ongletsRow: { flexDirection: 'row', gap: 20, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: colors.border, marginTop: 14 },
  ongletItem: { paddingBottom: 12 },
  ongletText: { fontFamily: fonts.display, fontSize: 18, color: colors.textSecondary },
  ongletTextActive: { color: colors.accent },
  trait: { position: 'absolute', bottom: 0, height: 2, borderRadius: 1, backgroundColor: colors.accent },
  contenu: { flex: 1 },
  section: { paddingHorizontal: MARGE, marginTop: 24 },
  sectionTitre: { fontFamily: fonts.display, fontSize: 26, color: colors.textPrimary, marginBottom: 12 },
  filtres: { gap: 8, paddingBottom: 14 },
  puce: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  puceActive: { borderColor: colors.accent, backgroundColor: colors.stone },
  puceTexte: { fontFamily: fonts.uiMedium, fontSize: 13, color: colors.textSecondary },
  puceTexteActive: { color: colors.accent },
  grille: { flexDirection: 'row', flexWrap: 'wrap', gap: ECART },
});
