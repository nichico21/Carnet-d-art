import React, { useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FacetteValeur } from '../data/artworks.generated';
import { colors } from '../theme/colors';
import { fonts } from '../theme/typography';

const MARGE = 20;
const ECART = 12;

/**
 * La vue « Mouvements » du catalogue : un bloc par mouvement de la grille d'analyse, deux par ligne, de la même taille que les
 * albums de « Mes collections ». Pour l'instant les blocs n'ont pas d'illustration (l'association des œuvres aux mouvements
 * n'est pas terminée) ; toucher un bloc ouvre les œuvres de ce mouvement.
 */
export function MouvementsView({ mouvements, facettes, onSelect }: { mouvements: readonly string[]; facettes: readonly FacetteValeur[]; onSelect: (mouvement: string) => void }) {
  const { width } = useWindowDimensions();
  const largeur = Math.floor((width - 2 * MARGE - ECART) / 2);
  const donnees = useMemo(() => {
    const compte = new Map(facettes.map((f) => [f.valeur, f.nombre] as const));
    return mouvements.map((nom) => ({ nom, nombre: compte.get(nom) ?? 0 }));
  }, [mouvements, facettes]);

  return (
    <FlatList
      data={donnees}
      numColumns={2}
      keyExtractor={(m) => m.nom}
      columnWrapperStyle={styles.ligne}
      contentContainerStyle={styles.liste}
      renderItem={({ item }) => (
        <Pressable style={{ width: largeur }} onPress={() => onSelect(item.nom)} accessibilityRole="button" accessibilityLabel={`Voir les œuvres du mouvement ${item.nom}`}>
          <View style={[styles.bloc, { width: largeur, height: largeur }]}>
            <Ionicons name="color-palette-outline" size={30} color={colors.textSecondary} style={styles.icone} />
          </View>
          <Text style={styles.nom} numberOfLines={2}>
            {item.nom}
          </Text>
          <Text style={styles.detail}>{item.nombre === 0 ? 'Aucune œuvre pour l’instant' : item.nombre === 1 ? '1 œuvre' : `${item.nombre} œuvres`}</Text>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  liste: { paddingBottom: 24 },
  ligne: { gap: ECART, paddingHorizontal: MARGE, marginBottom: 16 },
  bloc: { borderRadius: 16, overflow: 'hidden', backgroundColor: colors.stone, alignItems: 'center', justifyContent: 'center' },
  icone: { opacity: 0.5 },
  nom: { marginTop: 8, fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.textPrimary },
  detail: { marginTop: 1, fontFamily: fonts.ui, fontSize: 13, color: colors.textSecondary },
});
