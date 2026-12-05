import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';

// Les mêmes durées que la transition entre onglets de l'accueil de la Veille (en millisecondes) :
// le contenu s'efface vite, puis le nouveau apparaît en glissant ; le trait rouge glisse d'un onglet à l'autre.
const SORTIE = 90;
const ENTREE = 230;
const GLISSEMENT = 22;
const GLISSEMENT_TRAIT = 260;

type Mesure = { x: number; largeur: number } | undefined;

interface Props<T extends string> {
  onglets: readonly T[];
  /** Le contenu à afficher pour un onglet. */
  rendu: (onglet: T) => React.ReactNode;
}

/** Une rangée d'onglets avec un trait qui glisse, et en dessous le contenu de l'onglet choisi, avec sa transition. */
export function OngletsAnimes<T extends string>({ onglets, rendu }: Props<T>) {
  // L'onglet choisi (qui commande le trait rouge) et l'onglet dont le contenu est affiché : ils diffèrent le temps de l'effacement.
  const [ongletActif, setOngletActif] = useState<T>(onglets[0]);
  const [ongletAffiche, setOngletAffiche] = useState<T>(onglets[0]);
  const opacite = useRef(new Animated.Value(1)).current;
  const decalage = useRef(new Animated.Value(0)).current;
  const jeton = useRef(0);

  function changerOnglet(nouveau: T) {
    if (nouveau === ongletActif) return;
    const direction = onglets.indexOf(nouveau) > onglets.indexOf(ongletActif) ? 1 : -1;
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

  // Le trait se place sans animation la première fois.
  const [mesures, setMesures] = useState<Mesure[]>(onglets.map(() => undefined));
  const gauche = useRef(new Animated.Value(0)).current;
  const largeurTrait = useRef(new Animated.Value(0)).current;
  const traitPlace = useRef(false);

  useEffect(() => {
    const m = mesures[onglets.indexOf(ongletActif)];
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
  }, [ongletActif, mesures, onglets, gauche, largeurTrait]);

  return (
    <View style={styles.conteneur}>
      <View style={styles.ongletsRow}>
        {onglets.map((o, i) => (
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

      <Animated.View style={[styles.contenu, { opacity: opacite, transform: [{ translateX: decalage }] }]}>{rendu(ongletAffiche)}</Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  conteneur: { flex: 1 },
  ongletsRow: { flexDirection: 'row', gap: 20, paddingHorizontal: 20, paddingTop: 16, borderBottomWidth: 1, borderBottomColor: colors.border },
  ongletItem: { paddingBottom: 12 },
  ongletText: { fontFamily: fonts.display, fontSize: 18, color: colors.textSecondary },
  ongletTextActive: { color: colors.accent },
  trait: { position: 'absolute', bottom: 0, height: 2, borderRadius: 1, backgroundColor: colors.accent },
  contenu: { flex: 1 },
});
