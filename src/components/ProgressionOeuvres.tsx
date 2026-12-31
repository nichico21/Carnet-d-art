import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Animated, StyleSheet, View, ViewToken, useWindowDimensions } from 'react-native';
import { colors } from '../theme/colors';

/** Une ligne de la liste compte dès qu'elle apparaît à l'écran. À passer à la FlatList avec `onVisibles`. */
export const VISIBILITE_PROGRESSION = { viewAreaCoveragePercentThreshold: 0 };

/**
 * La part des œuvres déjà défilées, de 0 à 1. `quantites` donne le nombre d'œuvres de chaque ligne de la liste
 * (une rangée, un bloc de mosaïque ou une seule œuvre). La valeur est animée sans redessiner l'écran.
 */
export function useProgression(quantites: readonly number[]) {
  const part = useRef(new Animated.Value(0)).current;
  const derniereLigne = useRef(0);

  // cumuls[i] : nombre d'œuvres jusqu'à la ligne i comprise
  const cumuls = useMemo(() => {
    let total = 0;
    return quantites.map((n) => (total += n));
  }, [quantites]);
  const cumulsRef = useRef(cumuls);
  cumulsRef.current = cumuls;

  const actualiser = useCallback(() => {
    const c = cumulsRef.current;
    const total = c[c.length - 1] ?? 0;
    const vues = c[Math.min(derniereLigne.current, c.length - 1)] ?? 0;
    Animated.timing(part, { toValue: total > 0 ? vues / total : 0, duration: 180, useNativeDriver: true }).start();
  }, [part]);

  // Un filtre ou une recherche change le total, même si les œuvres à l'écran restent les mêmes
  useEffect(actualiser, [cumuls, actualiser]);

  const onVisibles = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (viewableItems.length === 0) return;
      derniereLigne.current = Math.max(...viewableItems.map((v) => v.index ?? 0));
      actualiser();
    },
    [actualiser],
  );

  return { part, onVisibles };
}

/** Barre très fine au-dessus des œuvres : la partie colorée est ce qu'on a déjà parcouru. */
export function BarreProgression({ part, marge }: { part: Animated.Value; marge: number }) {
  const { width } = useWindowDimensions();
  const largeur = width - 2 * marge;
  return (
    <View style={[styles.piste, { marginHorizontal: marge }]} accessible={false}>
      <Animated.View style={[styles.parcouru, { transform: [{ translateX: part.interpolate({ inputRange: [0, 1], outputRange: [-largeur, 0] }) }] }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  piste: { height: 2, marginBottom: 6, overflow: 'hidden', backgroundColor: colors.border },
  parcouru: { width: '100%', height: '100%', backgroundColor: colors.accent },
});
