import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { ARTWORKS, FACETTES } from '../data/artworks.generated';
import { ARTISTES } from '../data/artistes.generated';
import { MOUVEMENTS } from '../data/mouvements.generated';
import { MUSEES } from '../data/musees.generated';
import { Artiste } from '../types/artiste';
import { Artwork } from '../types/artwork';
import { Musee } from '../types/musee';
import { ArtisteDetail } from '../components/artistes/ArtisteDetail';
import { ArtistesView } from '../components/artistes/ArtistesView';
import { ArtworkDetail } from '../components/ArtworkDetail';
import { ECART_GRILLE, MARGE_LISTE, RangeeOeuvres, useRangees } from '../components/RangeeOeuvres';
import { BlocMosaiqueOeuvres, useMosaique } from '../components/BlocMosaiqueOeuvres';
import { OeuvreFlux, PleinEcranOeuvre } from '../components/OeuvreFlux';
import { BarreProgression, VISIBILITE_PROGRESSION, useProgression } from '../components/ProgressionOeuvres';
import { MouvementsView } from '../components/mouvements/MouvementsView';
import { MouvementDetail } from '../components/mouvements/MouvementDetail';
import { RechercheOeuvres } from '../components/RechercheOeuvres';
import { FilterBar, FiltresActifs } from '../components/FilterBar';
import { MuseeDetail } from '../components/musees/MuseeDetail';
import { MuseesView } from '../components/musees/MuseesView';
import { TriOeuvres } from '../components/TriOeuvres';
import { AffichageOeuvres } from '../oeuvres/affichage';
import { correspondEpoque, trierEpoques } from '../oeuvres/epoque';
import { filtrerParRecherche } from '../oeuvres/recherche';
import { OrdreOeuvres, melanger, trierParAnnee } from '../oeuvres/tri';
import { FiltreCatalogue, consommerFiltreEnAttente, ecouterFiltreCatalogue } from '../store/filtreCatalogue';
import { colors } from '../theme/colors';
import { useCarnet } from '../store/CarnetContext';
import { fonts } from '../theme/typography';

const SOUS_ONGLETS = ['Catalogue', 'Mon carnet'] as const;
const VUES = ['Œuvres', 'Mouvements', 'Artistes', 'Musées'] as const;

/** Réglages communs aux trois affichages des œuvres. */
const REGLAGES_LISTE = { removeClippedSubviews: true, keyboardShouldPersistTaps: 'handled', keyboardDismissMode: 'on-drag', viewabilityConfig: VISIBILITE_PROGRESSION } as const;

export function CatalogueScreen() {
  const navigation = useNavigation();
  const [selected, setSelected] = useState<Artwork | null>(null);
  const [museeOuvert, setMuseeOuvert] = useState<Musee | null>(null);
  const [artisteOuvert, setArtisteOuvert] = useState<Artiste | null>(null);
  const [mouvementOuvert, setMouvementOuvert] = useState<string | null>(null);
  const [sousOnglet, setSousOnglet] = useState<(typeof SOUS_ONGLETS)[number]>('Catalogue');
  const [vue, setVue] = useState<(typeof VUES)[number]>('Œuvres');
  const [filtres, setFiltres] = useState<FiltresActifs>({});
  const [ordre, setOrdre] = useState<OrdreOeuvres>('aleatoire');
  const [recherche, setRecherche] = useState('');
  const [rechercheOuverte, setRechercheOuverte] = useState(false);
  const [affichage, setAffichage] = useState<AffichageOeuvres>('grille');
  const [agrandie, setAgrandie] = useState<Artwork | null>(null);
  const liste = useRef<FlatList>(null);
  // les époques de la liste de filtres sont classées du plus ancien siècle au plus récent
  const facettes = useMemo(() => ({ ...FACETTES, epoques: trierEpoques(FACETTES.epoques) }), []);
  const { notes, favoris, setNote, toggleFavori } = useCarnet();

  const base = useMemo(() => {
    if (sousOnglet === 'Catalogue') return ARTWORKS;
    return ARTWORKS.filter((a) => favoris[a.id] || (notes[a.id] ?? 0) > 0);
  }, [sousOnglet, favoris, notes]);

  const filtree = useMemo(() => {
    return base.filter((a) => {
      if (filtres.musee && a.lieuConservation !== filtres.musee) return false;
      if (filtres.mouvement && a.mouvement !== filtres.mouvement) return false;
      if (filtres.artiste && a.artiste !== filtres.artiste) return false;
      if (filtres.genre && !(a.themes ?? []).includes(filtres.genre)) return false;
      if (!correspondEpoque(a, filtres.epoque)) return false;
      return true;
    });
  }, [base, filtres]);

  const [data, setData] = useState<Artwork[]>([]);
  useEffect(() => {
    setData(melanger(filtree));
  }, [sousOnglet, filtres]);

  // « Aléatoire » garde la liste mélangée ci-dessus ; les deux autres ordres sont chronologiques
  const affichees = useMemo(() => (ordre === 'aleatoire' ? data : trierParAnnee(data, ordre)), [data, ordre]);
  // La recherche par nom réduit la liste sans la remélanger : l'ordre reste stable pendant la frappe
  const visibles = useMemo(() => filtrerParRecherche(affichees, recherche), [affichees, recherche]);
  const rangees = useRangees(visibles);
  const mosaique = useMosaique(visibles, affichage === 'mosaique');
  const quantites = useMemo(() => {
    if (affichage === 'grille') return rangees.map((r) => r.cases.length);
    if (affichage === 'mosaique') return mosaique.map((b) => b.cases.length);
    return visibles.map(() => 1);
  }, [affichage, rangees, mosaique, visibles]);
  const progression = useProgression(quantites);

  // Une fiche d'œuvre peut demander d'ouvrir le catalogue filtré sur un artiste ou un musée
  useEffect(() => {
    const appliquer = (filtre: FiltreCatalogue) => {
      setSousOnglet('Catalogue');
      setVue('Œuvres');
      setFiltres(filtre);
    };
    const enAttente = consommerFiltreEnAttente();
    if (enAttente) appliquer(enAttente);
    return ecouterFiltreCatalogue(appliquer);
  }, []);

  const basculerRecherche = () => {
    if (rechercheOuverte) setRecherche('');
    setRechercheOuverte(!rechercheOuverte);
    liste.current?.scrollToOffset({ offset: 0, animated: false });
  };

  const changerRecherche = (texte: string) => {
    setRecherche(texte);
    liste.current?.scrollToOffset({ offset: 0, animated: false });
  };

  const changerOrdre = (o: OrdreOeuvres) => {
    setOrdre(o);
    liste.current?.scrollToOffset({ offset: 0, animated: false });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.enteteLigne}>
        <Text style={styles.header}>{sousOnglet === 'Mon carnet' ? 'Mon carnet' : 'Catalogue'}</Text>
        <Pressable
          style={[styles.etoile, sousOnglet === 'Mon carnet' && styles.etoileActive]}
          onPress={() => setSousOnglet(sousOnglet === 'Mon carnet' ? 'Catalogue' : 'Mon carnet')}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={sousOnglet === 'Mon carnet' ? 'Revenir au catalogue' : 'Voir mon carnet'}
        >
          <Ionicons name={sousOnglet === 'Mon carnet' ? 'star' : 'star-outline'} size={21} color={sousOnglet === 'Mon carnet' ? colors.surface : colors.textPrimary} />
        </Pressable>
      </View>

      <View style={styles.vuesRow}>
        {VUES.map((v) => (
          <Pressable key={v} onPress={() => setVue(v)} style={styles.vueItem}>
            <Text style={[styles.vueText, vue === v && styles.vueTextActive]}>{v}</Text>
            {vue === v && <View style={styles.vueUnderline} />}
          </Pressable>
        ))}
      </View>

      {vue === 'Œuvres' && <FilterBar facettes={facettes} filtres={filtres} onChange={setFiltres} />}

      {vue === 'Œuvres' && data.length > 0 && (
        <TriOeuvres nombre={visibles.length} ordre={ordre} onChange={changerOrdre} onRecherche={basculerRecherche} rechercheActive={rechercheOuverte} affichage={affichage} onAffichage={setAffichage} />
      )}

      {vue === 'Œuvres' && rechercheOuverte && <RechercheOeuvres valeur={recherche} onChange={changerRecherche} autoFocus />}

      {vue === 'Œuvres' && (
        visibles.length === 0 ? (
          <Text style={styles.vide}>
            {recherche.trim() ? `Aucune œuvre ou aucun artiste ne correspond à « ${recherche.trim()} ».` : 'Aucune œuvre ne correspond à ces filtres.'}
          </Text>
        ) : (
          <>
            <BarreProgression part={progression.part} marge={affichage === 'flux' ? 0 : MARGE_LISTE} />
            {affichage === 'grille' && (
              <FlatList
                ref={liste}
                data={rangees}
                keyExtractor={(r) => r.key}
                renderItem={({ item }) => <RangeeOeuvres rangee={item} ecart={ECART_GRILLE} onPressItem={setSelected} />}
                contentContainerStyle={styles.list}
                initialNumToRender={6}
                maxToRenderPerBatch={4}
                windowSize={7}
                onViewableItemsChanged={progression.onVisibles}
                {...REGLAGES_LISTE}
              />
            )}
            {affichage === 'mosaique' && (
              <FlatList
                ref={liste}
                data={mosaique}
                keyExtractor={(b) => b.key}
                renderItem={({ item }) => <BlocMosaiqueOeuvres bloc={item} onPressItem={setSelected} />}
                contentContainerStyle={styles.list}
                initialNumToRender={3}
                maxToRenderPerBatch={3}
                windowSize={7}
                onViewableItemsChanged={progression.onVisibles}
                {...REGLAGES_LISTE}
              />
            )}
            {affichage === 'flux' && (
              <FlatList
                ref={liste}
                data={visibles}
                keyExtractor={(a) => a.id}
                renderItem={({ item }) => <OeuvreFlux artwork={item} onVoirFiche={setSelected} onAgrandir={setAgrandie} />}
                contentContainerStyle={styles.flux}
                initialNumToRender={2}
                maxToRenderPerBatch={2}
                windowSize={5}
                onViewableItemsChanged={progression.onVisibles}
                {...REGLAGES_LISTE}
              />
            )}
          </>
        )
      )}

      {vue === 'Mouvements' && (
        <MouvementsView mouvements={MOUVEMENTS} artworks={ARTWORKS} facettes={FACETTES.mouvements} onOuvrir={setMouvementOuvert} />
      )}
      {vue === 'Artistes' && (
        <ArtistesView
          artistes={ARTISTES}
          artworks={ARTWORKS}
          facettesArtistes={FACETTES.artistes}
          onOuvrirArtiste={setArtisteOuvert}
          onSelectArtisteCatalogue={(nom) => {
            setFiltres({ artiste: nom });
            setVue('Œuvres');
          }}
        />
      )}
      {vue === 'Musées' && (
        <MuseesView
          musees={MUSEES}
          artworks={ARTWORKS}
          lieux={FACETTES.musees}
          onOuvrirMusee={setMuseeOuvert}
          onSelectLieu={(v) => {
            setFiltres({ musee: v });
            setVue('Œuvres');
          }}
        />
      )}

      <ArtisteDetail
        artiste={artisteOuvert}
        onClose={() => setArtisteOuvert(null)}
        onOuvrirExposition={(expositionId) => {
          setArtisteOuvert(null);
          (navigation.navigate as (name: string, params?: object) => void)('Accueil', {
            screen: 'Expositions',
            params: { expositionId },
          });
        }}
      />

      <MuseeDetail
        musee={museeOuvert}
        onClose={() => setMuseeOuvert(null)}
        onOuvrirExposition={(expositionId) => {
          setMuseeOuvert(null);
          (navigation.navigate as (name: string, params?: object) => void)('Accueil', {
            screen: 'Expositions',
            params: { expositionId },
          });
        }}
      />

      <MouvementDetail
        mouvement={mouvementOuvert}
        onClose={() => setMouvementOuvert(null)}
        nombre={FACETTES.mouvements.find((f) => f.valeur === mouvementOuvert)?.nombre ?? 0}
        onVoirCatalogue={(mouvement) => {
          setMouvementOuvert(null);
          setSousOnglet('Catalogue');
          setFiltres({ mouvement });
          setVue('Œuvres');
        }}
      />

      <PleinEcranOeuvre artwork={agrandie} onClose={() => setAgrandie(null)} />

      <ArtworkDetail
        artwork={selected}
        onClose={() => setSelected(null)}
        note={selected ? notes[selected.id] ?? 0 : 0}
        onChangeNote={(note) => selected && setNote(selected.id, note)}
        favori={selected ? favoris[selected.id] ?? false : false}
        onToggleFavori={() => selected && toggleFavori(selected.id)}
        onNavigateTab={(tab) => {
          setSelected(null);
          navigation.navigate(tab as never);
        }}
        onOuvrirBoutique={(artworkId) => {
          setSelected(null);
          (navigation.navigate as (name: string, params?: object) => void)('Boutique', { artworkId });
        }}
        liste={visibles}
        onChangerOeuvre={setSelected}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  enteteLigne: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  header: { fontFamily: fonts.display, fontSize: 38, color: colors.textPrimary },
  etoile: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.stone, alignItems: 'center', justifyContent: 'center' },
  etoileActive: { backgroundColor: colors.accent },
  vuesRow: {
    flexDirection: 'row',
    gap: 22,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    marginBottom: 14,
  },
  vueItem: { paddingBottom: 10 },
  vueText: { fontFamily: fonts.display, fontSize: 19, color: colors.textSecondary },
  vueTextActive: { color: colors.accent },
  vueUnderline: { height: 2, backgroundColor: colors.accent, marginTop: 8, borderRadius: 1 },
  vide: { fontFamily: fonts.ui, fontSize: 14, color: colors.textSecondary, textAlign: 'center', marginTop: 40, paddingHorizontal: 32 },
  flux: { paddingBottom: 24 },
    list: { paddingHorizontal: MARGE_LISTE, paddingBottom: 24 },
});
