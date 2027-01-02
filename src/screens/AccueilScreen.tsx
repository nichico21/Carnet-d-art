import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, StatusBar, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { ACCROCHES_OEUVRES, OEUVRES_CHOISIES } from '../accueil/selection';
import { expoAMettreEnAvant, veillePourAccueil } from '../accueil/accueil';
import { construireBandeau, DiapoBandeau } from '../accueil/bandeau';
import { oeuvresPourVignettes } from '../accueil/vignettes';
import { ArtworkDetail } from '../components/ArtworkDetail';
import { ExpositionCard } from '../components/ExpositionCard';
import { ArtisteDetail } from '../components/artistes/ArtisteDetail';
import { BandeauDuJour, RECOUVREMENT_FEUILLE } from '../components/accueil/BandeauDuJour';
import { CarteOeuvre } from '../components/accueil/CarteOeuvre';
import { CarteVeille } from '../components/accueil/CarteVeille';
import { EnteteSection } from '../components/accueil/EnteteSection';
import { CarteSalle } from '../components/musee/CarteSalle';
import { EntreeMusee, MuseeVirtuel } from '../components/musee/MuseeVirtuel';
import { ContenuDetail } from '../components/veille/ContenuDetail';
import { ARTISTES } from '../data/artistes.generated';
import { ARTWORKS } from '../data/artworks.generated';
import { EXPOSITIONS } from '../data/expositions.generated';
import { JEUX } from '../data/jeux';
import { DERNIERS_AJOUTS } from '../data/veille.generated';
import { expositionALaUne } from '../expositions/alaune';
import { jourISO } from '../games/progression';
import { SALLES } from '../musee/salles';
import { useCarnet } from '../store/CarnetContext';
import { Artiste } from '../types/artiste';
import { Artwork } from '../types/artwork';
import { ContenuVeille } from '../types/veille';
import { colors } from '../theme/colors';

/** Hauteur du bandeau sous la barre d'état du téléphone. */
const HAUTEUR_BANDEAU = 455;

export function AccueilScreen() {
  const navigation = useNavigation();
  const estAffiche = useIsFocused();
  const insets = useSafeAreaInsets();
    const { notes, favoris, setNote, toggleFavori, expositionsFavorites, toggleExpositionFavori, setVeilleDerniereConsultation } = useCarnet();
  const [oeuvreOuverte, setOeuvreOuverte] = useState<Artwork | null>(null);
  const [artisteOuvert, setArtisteOuvert] = useState<Artiste | null>(null);
  const [contenuOuvert, setContenuOuvert] = useState<ContenuVeille | null>(null);
  const [musee, setMusee] = useState<EntreeMusee | null>(null);
  const fermerMusee = useCallback(() => setMusee(null), []);
  const [bandeauPasse, setBandeauPasse] = useState(false);

  const aller = navigation.navigate as (nom: string, params?: object) => void;
  const jour = jourISO();

  // Dans une fenêtre Android, la valeur de la bibliothèque peut être trop petite :
  // on prend le plus grand de deux nombres (la sienne et la hauteur de la barre d'état).
  const haut = Math.max(insets.top, StatusBar.currentHeight ?? 0);
  const hauteurBandeau = haut + HAUTEUR_BANDEAU;

  // Le bandeau : l'œuvre, l'artiste et le jeu du jour (stables pour la journée)
  const diapos = useMemo(
    () => construireBandeau({ oeuvres: ARTWORKS, artistes: ARTISTES, jeux: JEUX, jour, choisies: OEUVRES_CHOISIES, accroches: ACCROCHES_OEUVRES }),
    [jour],
  );
  // « Découvrez de nouveaux horizons » : des œuvres de format presque carré, hors celle du bandeau
  const vignettes = useMemo(
    () => oeuvresPourVignettes(ARTWORKS, jour, { exclure: diapos.flatMap((d) => (d.action.type === 'oeuvre' ? [d.action.oeuvre.id] : [])) }),
    [jour, diapos],
  );
  const veille = useMemo(() => veillePourAccueil(DERNIERS_AJOUTS, 6), []);
  // Tirée au hasard à chaque ouverture de l'application, puis conservée pendant la session ;
  // s'il n'y a aucune exposition en cours, la prochaine à venir.
  const expoChoisie = useMemo(() => expoAMettreEnAvant(EXPOSITIONS, jourISO(), expositionALaUne(EXPOSITIONS, jourISO())), []);

  const avecBandeau = diapos.length > 0;

  const ouvrirDiapo = (diapo: DiapoBandeau) => {
    const action = diapo.action;
    if (action.type === 'oeuvre') setOeuvreOuverte(action.oeuvre);
    else if (action.type === 'artiste') setArtisteOuvert(action.artiste);
    else aller('Jeux', { screen: action.ecran });
  };

    // Une carte de la Veille ouvre la fiche du contenu, comme dans l'onglet Explorer
  const ouvrirContenu = (contenu: ContenuVeille) => {
    setVeilleDerniereConsultation(contenu.id);
    setContenuOuvert(contenu);
  };

  // Quand la feuille ivoire atteint la barre d'état : icônes sombres, et un fond plein derrière elles
  const surDefilement = (e: { nativeEvent: { contentOffset: { y: number } } }) => {
    const passe = e.nativeEvent.contentOffset.y > hauteurBandeau - RECOUVREMENT_FEUILLE - haut - 8;
    setBandeauPasse((avant) => (avant === passe ? avant : passe));
  };

  return (
    <View style={styles.container}>
      {estAffiche ? <StatusBar translucent backgroundColor="transparent" barStyle={avecBandeau && !bandeauPasse ? 'light-content' : 'dark-content'} /> : null}

      <ScrollView showsVerticalScrollIndicator={false} removeClippedSubviews={false} onScroll={surDefilement} scrollEventThrottle={16} contentContainerStyle={styles.contenu}>
        {avecBandeau ? (
          <BandeauDuJour diapos={diapos} haut={haut} hauteur={hauteurBandeau} onOuvrir={ouvrirDiapo} />
        ) : null}

        <View collapsable={false} style={[styles.feuille, avecBandeau ? null : { marginTop: 0, paddingTop: haut + 8 }]}>
          {vignettes.length > 0 ? (
            <View collapsable={false}>
              <EnteteSection titre="Découvrez de nouveaux horizons" onVoirTout={() => aller('Carnet')} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rangeeFixe} contentContainerStyle={styles.rangee}>
                {vignettes.map((o) => (
                  <CarteOeuvre key={o.id} oeuvre={o} onPress={() => setOeuvreOuverte(o)} />
                ))}
              </ScrollView>
            </View>
          ) : null}

          <View collapsable={false}>
            <EnteteSection titre="Le musée virtuel" action="Mon musée" onVoirTout={() => setMusee({})} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rangeeFixe} contentContainerStyle={styles.rangee}>
              {SALLES.map((s) => (
                <CarteSalle key={s.id} salle={s} onPress={() => setMusee({ salle: s.id })} />
              ))}
            </ScrollView>
          </View>

          {veille.length > 0 ? (
            <View collapsable={false}>
              <EnteteSection titre="Derniers ajouts de la Veille culturelle" onVoirTout={() => aller('Explorer')} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rangeeFixe} contentContainerStyle={styles.rangee}>
                {veille.map((c) => (
                  <CarteVeille key={c.id} contenu={c} onPress={() => ouvrirContenu(c)} />
                ))}
              </ScrollView>
            </View>
          ) : null}

          {expoChoisie ? (
            <View collapsable={false}>
              <EnteteSection titre="Les expos à ne pas rater" onVoirTout={() => aller('Expositions')} />
              <View style={styles.carteExpo}>
                <ExpositionCard
                  exposition={expoChoisie.exposition}
                  statut={expoChoisie.aVenir ? 'a_venir' : 'a_laffiche'}
                  favori={expositionsFavorites[expoChoisie.exposition.id] ?? false}
                  onToggleFavori={() => toggleExpositionFavori(expoChoisie.exposition.id)}
                  onPress={() => aller('Expositions', { expositionId: expoChoisie.exposition.id })}
                />
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>

      {bandeauPasse ? <View pointerEvents="none" style={[styles.fondBarreEtat, { height: haut }]} /> : null}

            <ContenuDetail contenu={contenuOuvert} onClose={() => setContenuOuvert(null)} />

      <MuseeVirtuel entree={musee} onFermer={fermerMusee} />

      <ArtworkDetail
        artwork={oeuvreOuverte}
        onClose={() => setOeuvreOuverte(null)}
        note={oeuvreOuverte ? notes[oeuvreOuverte.id] ?? 0 : 0}
        onChangeNote={(note) => oeuvreOuverte && setNote(oeuvreOuverte.id, note)}
        favori={oeuvreOuverte ? favoris[oeuvreOuverte.id] ?? false : false}
        onToggleFavori={() => oeuvreOuverte && toggleFavori(oeuvreOuverte.id)}
        onNavigateTab={(tab) => {
          setOeuvreOuverte(null);
          navigation.navigate(tab as never);
        }}
        onOuvrirBoutique={(artworkId) => {
          setOeuvreOuverte(null);
          aller('Boutique', { artworkId });
        }}
      />

      <ArtisteDetail
        artiste={artisteOuvert}
        onClose={() => setArtisteOuvert(null)}
        onOuvrirExposition={(expositionId) => {
          setArtisteOuvert(null);
          aller('Expositions', { expositionId });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  contenu: { paddingBottom: 24 },
  feuille: { marginTop: -RECOUVREMENT_FEUILLE, paddingTop: 4, paddingBottom: 12, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: colors.background },
  rangeeFixe: { flexGrow: 0 },
  carteExpo: { paddingHorizontal: 20 },
  rangee: { paddingHorizontal: 20, gap: 12, alignItems: 'flex-start' },
  fondBarreEtat: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.background },
});
