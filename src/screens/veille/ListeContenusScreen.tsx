import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { DERNIERS_AJOUTS } from '../../data/veille.generated';
import { AjoutListItem } from '../../components/veille/AjoutListItem';
import { ContenuDetail } from '../../components/veille/ContenuDetail';
import { RubriqueScreen } from './RubriqueScreen';
import { ExploreStackParamList } from '../../navigation/ExploreStack';
import { useCarnet } from '../../store/CarnetContext';
import { ContenuVeille } from '../../types/veille';
import { CategorieEnregistree, LIBELLES_CATEGORIE, compterEnregistres, contenusDeRubrique, contenusEnregistres, libelleNombre, titreListe } from '../../veille/rubriques';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';

type Filtre = 'tous' | CategorieEnregistree;
const FILTRES: Filtre[] = ['tous', 'aLire', 'aEcouter', 'aRegarder'];

/**
 * Une page de liste de contenus, pour deux usages : les contenus enregistrés (avec un filtre par catégorie) ou
 * les contenus d'une rubrique. Le titre et le nombre de contenus sont tout en haut, la liste en dessous.
 */
function ListeEnregistres() {
  const navigation = useNavigation();
  const route = useRoute<RouteProp<ExploreStackParamList, 'ListeContenus'>>();
  const params = route.params ?? { mode: 'enregistres' as const };
  const { veilleEnregistres, setVeilleDerniereConsultation } = useCarnet();
  const [filtre, setFiltre] = useState<Filtre>(params.mode === 'enregistres' ? params.categorie ?? 'tous' : 'tous');
  const [selectionne, setSelectionne] = useState<ContenuVeille | null>(null);

  const enregistres = params.mode === 'enregistres';
  const compteurs = useMemo(() => compterEnregistres(DERNIERS_AJOUTS, veilleEnregistres), [veilleEnregistres]);
  const liste = useMemo(
    () =>
      params.mode === 'rubrique'
        ? contenusDeRubrique(DERNIERS_AJOUTS, params.rubrique)
        : contenusEnregistres(DERNIERS_AJOUTS, veilleEnregistres, filtre === 'tous' ? undefined : filtre),
    [params, veilleEnregistres, filtre],
  );
  const titre = params.mode === 'rubrique' ? titreListe(params) : titreListe({ mode: 'enregistres', categorie: filtre === 'tous' ? undefined : filtre });

  function ouvrir(contenu: ContenuVeille) {
    setVeilleDerniereConsultation(contenu.id);
    setSelectionne(contenu);
  }

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <View style={styles.entete}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} accessibilityRole="button" accessibilityLabel="Retour">
          <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
        </Pressable>
        <View style={styles.titres}>
          <Text style={styles.titre} numberOfLines={2}>
            {titre}
          </Text>
          <Text style={styles.nombre}>{libelleNombre(liste.length)}</Text>
        </View>
      </View>

      {enregistres ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filtresFixe} contentContainerStyle={styles.filtres}>
          {FILTRES.map((f) => {
            const actif = f === filtre;
            const total = f === 'tous' ? compteurs.total : compteurs[f];
            return (
              <Pressable key={f} onPress={() => setFiltre(f)} style={[styles.pastille, actif ? styles.pastilleActive : null]} accessibilityRole="button">
                <Text style={[styles.pastilleTexte, actif ? styles.pastilleTexteActive : null]}>
                  {f === 'tous' ? 'Tous' : LIBELLES_CATEGORIE[f]} ({total})
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      <FlatList
        data={liste}
        keyExtractor={(c: ContenuVeille) => c.id}
        renderItem={({ item }: { item: ContenuVeille }) => (
          <View style={styles.ligne}>
            <AjoutListItem contenu={item} onPress={() => ouvrir(item)} />
          </View>
        )}
        ListEmptyComponent={
          <Text style={styles.vide}>
            {enregistres ? "Aucun contenu enregistré ici pour l'instant. Touche le signet d'un contenu pour le retrouver dans cette liste." : "Aucun contenu dans cette rubrique pour l'instant."}
          </Text>
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.liste}
      />

      <ContenuDetail contenu={selectionne} onClose={() => setSelectionne(null)} />
    </SafeAreaView>
  );
}

/** Une rubrique s'ouvre sur sa propre page (bandeau et trois onglets) ; les contenus enregistrés gardent la liste simple. */
export function ListeContenusScreen() {
  const route = useRoute<RouteProp<ExploreStackParamList, 'ListeContenus'>>();
  const params = route.params;
  return params?.mode === 'rubrique' ? <RubriqueScreen rubrique={params.rubrique} /> : <ListeEnregistres />;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  entete: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 6 },
  titres: { flex: 1 },
  titre: { fontFamily: fonts.display, fontSize: 32, lineHeight: 35, color: colors.textPrimary },
  nombre: { marginTop: 4, fontFamily: fonts.uiMedium, fontSize: 14, color: colors.textSecondary },
  filtresFixe: { flexGrow: 0 },
  filtres: { paddingHorizontal: 20, paddingVertical: 12, gap: 8 },
  pastille: { paddingHorizontal: 14, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.stone },
  pastilleActive: { backgroundColor: colors.textPrimary },
  pastilleTexte: { fontFamily: fonts.uiMedium, fontSize: 13, color: colors.textPrimary },
  pastilleTexteActive: { color: '#FFFFFF' },
  liste: { paddingHorizontal: 20, paddingBottom: 32 },
  ligne: { borderBottomWidth: 1, borderBottomColor: colors.border },
  vide: { paddingTop: 24, fontFamily: fonts.ui, fontSize: 15, lineHeight: 22, color: colors.textSecondary },
});
