import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { DERNIERS_AJOUTS } from '../../data/veille.generated';
import { AjoutListItem } from '../../components/veille/AjoutListItem';
import { ContenuDetail } from '../../components/veille/ContenuDetail';
import { OngletDerniersAjouts } from '../../components/veille/OngletDerniersAjouts';
import { OngletPlusConsultes } from '../../components/veille/OngletPlusConsultes';
import { OngletsAnimes } from '../../components/veille/OngletsAnimes';
import { useCarnet } from '../../store/CarnetContext';
import { ContenuVeille } from '../../types/veille';
import { ILLUSTRATIONS_RUBRIQUES, sourceIllustration } from '../../veille/illustrations';
import { RubriqueVeille, contenusDeRubrique } from '../../veille/rubriques';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';

const ONGLETS = ['Pour vous', 'Derniers ajouts', 'Les plus consultés'] as const;

/** Hauteur du bandeau sous la barre d'état du téléphone : le réglage à changer pour un bandeau plus ou moins haut. */
const HAUTEUR_BANDEAU = 170;
/** Hauteur du bas du bandeau recouverte par la feuille arrondie qui remonte dessus. */
const RECOUVREMENT = 24;

const DEGRADE_HAUT = ['rgba(10,8,6,0.5)', 'rgba(10,8,6,0)'] as const;
const DEGRADE_BAS = ['rgba(10,8,6,0)', 'rgba(10,8,6,0.72)'] as const;

/**
 * La page d'une rubrique de la Veille (Œuvres, Artistes, Mouvements…) : l'illustration du galet en bandeau, avec le nom de la
 * rubrique au centre, puis les trois onglets de l'accueil de la Veille, limités aux contenus de la rubrique.
 */
export function RubriqueScreen({ rubrique }: { rubrique: RubriqueVeille }) {
  const navigation = useNavigation();
  const estAffiche = useIsFocused();
  const insets = useSafeAreaInsets();
  const { setVeilleDerniereConsultation } = useCarnet();
  const [selectionne, setSelectionne] = useState<ContenuVeille | null>(null);

  // Dans une fenêtre Android, la valeur de la bibliothèque peut être trop petite : on prend le plus grand des deux nombres.
  const haut = Math.max(insets.top, StatusBar.currentHeight ?? 0);
  const illustration = sourceIllustration(ILLUSTRATIONS_RUBRIQUES[rubrique]);
  const claire = illustration !== undefined;
  const contenus = useMemo(() => contenusDeRubrique(DERNIERS_AJOUTS, rubrique), [rubrique]);

  function ouvrir(contenu: ContenuVeille) {
    setVeilleDerniereConsultation(contenu.id);
    setSelectionne(contenu);
  }

  return (
    <View style={styles.container}>
      {estAffiche ? <StatusBar translucent backgroundColor="transparent" barStyle={claire ? 'light-content' : 'dark-content'} /> : null}

      <View style={[styles.bandeau, { height: haut + HAUTEUR_BANDEAU }, claire ? null : styles.bandeauUni]}>
        {illustration !== undefined ? (
          <>
            <Image source={illustration} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} cachePolicy="memory-disk" />
            <LinearGradient colors={DEGRADE_HAUT} style={styles.degradeHaut} pointerEvents="none" />
            <LinearGradient colors={DEGRADE_BAS} style={styles.degradeBas} pointerEvents="none" />
          </>
        ) : null}

        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={10}
          style={[styles.retour, { top: haut + 8 }, claire ? styles.retourClair : styles.retourUni]}
          accessibilityRole="button"
          accessibilityLabel="Retour"
        >
          <Ionicons name="arrow-back" size={22} color={claire ? '#FFFFFF' : colors.textPrimary} />
        </Pressable>

                <View style={[styles.titres, { paddingTop: haut }]} pointerEvents="none">
          <Text style={[styles.titre, claire ? styles.titreClair : null]} numberOfLines={2}>
            {rubrique}
          </Text>
        </View>
      </View>

      <View style={styles.feuille}>
        <OngletsAnimes
          onglets={ONGLETS}
          rendu={(onglet) =>
            onglet === 'Pour vous' ? (
              <PourVous contenus={contenus} onOuvrir={ouvrir} />
            ) : onglet === 'Derniers ajouts' ? (
              <OngletDerniersAjouts rubrique={rubrique} onOuvrir={ouvrir} />
            ) : (
              <OngletPlusConsultes rubrique={rubrique} onOuvrir={ouvrir} />
            )
          }
        />
      </View>

      <ContenuDetail contenu={selectionne} onClose={() => setSelectionne(null)} />
    </View>
  );
}

/** L'onglet « Pour vous » d'une rubrique : ses contenus, en liste détaillée comme dans « Derniers ajouts ». */
function PourVous({ contenus, onOuvrir }: { contenus: readonly ContenuVeille[]; onOuvrir: (contenu: ContenuVeille) => void }) {
  return (
    <FlatList
      data={contenus}
      keyExtractor={(c: ContenuVeille) => c.id}
      renderItem={({ item }: { item: ContenuVeille }) => <AjoutListItem contenu={item} onPress={() => onOuvrir(item)} />}
      ListEmptyComponent={<Text style={styles.vide}>Aucun contenu dans cette rubrique pour l'instant.</Text>}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.liste}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  bandeau: { justifyContent: 'flex-end', backgroundColor: '#171513' },
  bandeauUni: { backgroundColor: colors.stone },
  degradeHaut: { position: 'absolute', top: 0, left: 0, right: 0, height: 110 },
  degradeBas: { position: 'absolute', bottom: 0, left: 0, right: 0, height: '75%' },
  retour: { position: 'absolute', left: 16, width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  retourClair: { backgroundColor: 'rgba(0,0,0,0.35)' },
  retourUni: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
    titres: { position: 'absolute', top: 0, left: 0, right: 0, bottom: RECOUVREMENT, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 60 },
  titre: { fontFamily: fonts.display, fontSize: 34, lineHeight: 37, textAlign: 'center', color: colors.textPrimary },
  titreClair: { color: '#FFFFFF' },
  feuille: { flex: 1, marginTop: -RECOUVREMENT, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden', backgroundColor: colors.background },
  liste: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 },
  vide: { paddingTop: 24, fontFamily: fonts.ui, fontSize: 15, lineHeight: 22, color: colors.textSecondary },
});
