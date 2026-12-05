import React from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { ILLUSTRATIONS_RUBRIQUES, sourceIllustration } from '../../veille/illustrations';
import { RUBRIQUES_VEILLE, RubriqueVeille, libelleNombre } from '../../veille/rubriques';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';

/** Hauteur d'un galet, en points : le réglage à changer pour que les six galets tiennent à l'écran. */
const HAUTEUR_GALET = 78;
/** Espace entre les deux colonnes, puis entre les lignes. */
const ECART_COLONNES = 10;
const ECART_LIGNES = 8;

const DEGRADE = ['rgba(10,8,6,0.05)', 'rgba(10,8,6,0.72)'] as const;

interface Props {
  onPress: (rubrique: RubriqueVeille) => void;
  /** Nombre de contenus par rubrique : non affiché, lu seulement par les lecteurs d'écran. */
  compteurs?: Readonly<Record<RubriqueVeille, number>>;
}

/**
 * Les six galets des rubriques, deux par ligne : l'illustration que tu as choisie (voir illustrations.ts) et le nom de la
 * rubrique en grand. Sans illustration, le galet est uni et son titre sombre.
 */
export function GaletsRubriques({ onPress, compteurs }: Props) {
  const { width } = useWindowDimensions();
  const largeur = Math.floor((width - 40 - ECART_COLONNES) / 2);

  return (
    <View style={styles.grille}>
      {RUBRIQUES_VEILLE.map((rubrique) => {
        const illustration = sourceIllustration(ILLUSTRATIONS_RUBRIQUES[rubrique]);
        const nombre = compteurs?.[rubrique];
        return (
          <Pressable
            key={rubrique}
            onPress={() => onPress(rubrique)}
            style={[styles.galet, { width: largeur, height: HAUTEUR_GALET }, illustration === undefined ? styles.galetUni : null]}
            accessibilityRole="button"
            accessibilityLabel={nombre === undefined ? rubrique : `${rubrique} : ${libelleNombre(nombre)}`}
          >
            {illustration !== undefined ? (
              <>
                <Image source={illustration} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} cachePolicy="memory-disk" />
                <LinearGradient colors={DEGRADE} style={StyleSheet.absoluteFill} pointerEvents="none" />
              </>
            ) : null}
            <Text style={[styles.libelle, illustration !== undefined ? styles.libelleClair : null]} numberOfLines={2}>
              {rubrique}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grille: { flexDirection: 'row', flexWrap: 'wrap', columnGap: ECART_COLONNES, rowGap: ECART_LIGNES, paddingHorizontal: 20 },
  galet: { borderRadius: 22, overflow: 'hidden', justifyContent: 'center', alignItems: 'center', padding: 14, backgroundColor: colors.stone },
  galetUni: { borderWidth: 1, borderColor: colors.border },
  libelle: { fontFamily: fonts.display, fontSize: 24, lineHeight: 26, textAlign: 'center', color: colors.textPrimary },
  libelleClair: { color: '#FFFFFF' },
});
