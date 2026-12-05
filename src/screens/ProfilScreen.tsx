import React, { useMemo, useState } from 'react';
import { ScrollView, StatusBar, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { indexerOeuvres } from '../artistes/artistes';
import { ArtworkDetail } from '../components/ArtworkDetail';
import { RECOUVREMENT_FEUILLE } from '../components/accueil/BandeauDuJour';
import { EnteteSection } from '../components/accueil/EnteteSection';
import { ArtisteDetail } from '../components/artistes/ArtisteDetail';
import { RangeeArtistes, RangeeOeuvres, RangeeVilles, RubriqueVide, TuilesContenus } from '../components/profil/BlocsProfil';
import { OngletsProfil, OngletProfil } from '../components/profil/OngletsProfil';
import { CouvertureProfil, HAUTEUR_COUVERTURE, IdentiteProfil } from '../components/profil/EnteteProfil';
import { ProfilEdition } from '../components/profil/ProfilEdition';
import { ARTISTES } from '../data/artistes.generated';
import { ARTWORKS } from '../data/artworks.generated';
import { CONTENUS_VEILLE } from '../data/veille.generated';
import { jourISO } from '../games/progression';
import { construireProfilVue, libellesProfil } from '../profil/profil';
import { useCarnet } from '../store/CarnetContext';
import { useProfilLocal } from '../store/profilStore';
import { useVisites } from '../store/visites';
import { HistoriqueVisites } from '../components/profil/HistoriqueVisites';
import { AnalyseGouts } from '../components/profil/AnalyseGouts';
import { ContenusProfil } from '../components/profil/ContenusProfil';
import { repartirContenus } from '../veille/contenusProfil';
import { VisiteModal } from '../components/visite/VisiteModal';
import { NouvelleVisite } from '../components/visite/NouvelleVisite';
import { CollectionsProfil } from '../components/profil/CollectionsProfil';
import { CollectionModal } from '../components/collections/CollectionModal';
import { useCollections } from '../store/collections';
import { Artiste } from '../types/artiste';
import { Artwork } from '../types/artwork';
import { colors } from '../theme/colors';
import { ActualitesProfil } from '../components/profil/ActualitesProfil';
import { ResumeCarnet } from '../components/profil/ResumeCarnet';
import { useCouvertureAffichee } from '../store/couvertureStore';

type IdOnglet = 'gouts' | 'visites' | 'contenus' | 'collections' | 'actualites' | 'contributions';

const ONGLETS: OngletProfil<IdOnglet>[] = [
  { id: 'gouts', libelle: 'Mes goûts' },
  { id: 'visites', libelle: 'Mes visites' },
  { id: 'contenus', libelle: 'Mes contenus' },
  { id: 'collections', libelle: 'Mes collections' },
  { id: 'actualites', libelle: 'Mes actualités' },
  { id: 'contributions', libelle: 'Mes contributions' },
];
// sur le profil de quelqu'un d'autre, seuls ces onglets ont du sens
const ONGLETS_PUBLICS: IdOnglet[] = ['gouts', 'contenus', 'actualites'];

export function ProfilScreen() {
  const navigation = useNavigation();
  const estAffiche = useIsFocused();
  const insets = useSafeAreaInsets();
  const carnet = useCarnet();
  const { infos, photo, enregistrerInfos, definirPhoto } = useProfilLocal();
  const [oeuvreOuverte, setOeuvreOuverte] = useState<Artwork | null>(null);
  const [artisteOuvert, setArtisteOuvert] = useState<Artiste | null>(null);
    const [edition, setEdition] = useState(false);
    const { visites, actions: actionsVisites } = useVisites();
  const [choixDate, setChoixDate] = useState(false);
  const [visiteOuverte, setVisiteOuverte] = useState<string | null>(null);
  const [couverturePassee, setCouverturePassee] = useState(false);
  const [onglet, setOnglet] = useState<IdOnglet>('gouts');
    const couvertureAffichee = useCouvertureAffichee();
  const { collections } = useCollections();
  const [collectionOuverte, setCollectionOuverte] = useState<string | null>(null);

  const aller = navigation.navigate as (nom: string, params?: object) => void;

  // Dans une fenêtre Android, la valeur de la bibliothèque peut être trop petite :
  // on prend le plus grand de deux nombres (la sienne et la hauteur de la barre d'état).
  const haut = Math.max(insets.top, StatusBar.currentHeight ?? 0);
  const hauteurCouverture = haut + HAUTEUR_COUVERTURE;

  const parId = useMemo(() => indexerOeuvres(ARTWORKS), []);
  // la date d'ajout n'existe que si le carnet l'enregistre (voir CarnetContext) ; sans elle, les mieux notées passent en premier
  const datesAjout = (carnet as { datesAjout?: Record<string, number> }).datesAjout;
  const vue = useMemo(
    () =>
      construireProfilVue({
        infos,
        photo,
        oeuvres: ARTWORKS,
        artistes: ARTISTES,
        contenusVeille: CONTENUS_VEILLE,
        favoris: carnet.favoris,
        notes: carnet.notes,
        datesAjout,
        artistesFavoris: carnet.artistesFavoris,
        expositionsFavorites: carnet.expositionsFavorites,
        veilleEnregistres: carnet.veilleEnregistres,
        jeux: carnet.jeux,
        aujourdhui: jourISO(),
      }),
    [infos, photo, carnet.favoris, carnet.notes, datesAjout, carnet.artistesFavoris, carnet.expositionsFavorites, carnet.veilleEnregistres, carnet.jeux],
  );
  const libelles = libellesProfil(vue.estMoi);
    // les œuvres enregistrées dans le carnet : la matière de l'analyse des goûts
    const repartitionContenus = useMemo(() => repartirContenus(CONTENUS_VEILLE, carnet.veilleEnregistres, carnet.veilleConsommes ?? {}), [carnet.veilleEnregistres, carnet.veilleConsommes]);
    const oeuvresEnregistrees = useMemo(() => ARTWORKS.filter((a) => carnet.favoris[a.id]), [carnet.favoris]);
  const onglets = vue.estMoi ? ONGLETS : ONGLETS.filter((o) => ONGLETS_PUBLICS.includes(o.id));

  // Quand la feuille ivoire atteint la barre d'état : icônes sombres, et un fond plein derrière elles
  const surDefilement = (e: { nativeEvent: { contentOffset: { y: number } } }) => {
    const passe = e.nativeEvent.contentOffset.y > hauteurCouverture - RECOUVREMENT_FEUILLE - haut - 8;
    setCouverturePassee((avant) => (avant === passe ? avant : passe));
  };

  return (
    <View style={styles.container}>
      {estAffiche ? <StatusBar translucent backgroundColor="transparent" barStyle={couverturePassee ? 'dark-content' : 'light-content'} /> : null}

      <ScrollView showsVerticalScrollIndicator={false} removeClippedSubviews={false} onScroll={surDefilement} scrollEventThrottle={16} contentContainerStyle={styles.contenu}>
                <CouvertureProfil vue={vue} haut={haut} onModifier={() => setEdition(true)} couverture={couvertureAffichee} />

        <View collapsable={false} style={styles.feuille}>
          <IdentiteProfil vue={vue} onModifier={() => setEdition(true)} />

          

          <OngletsProfil onglets={onglets} actif={onglet} onChoisir={setOnglet} />

                    {onglet === 'gouts' ? (
            <View collapsable={false}>
                            <View style={styles.apercu}>
                <ResumeCarnet oeuvres={oeuvresEnregistrees} datesAjout={datesAjout ?? {}} onOuvrirOeuvre={setOeuvreOuverte} />
                <AnalyseGouts oeuvres={oeuvresEnregistrees} />
              </View>

              <EnteteSection titre={libelles.oeuvres} onVoirTout={() => aller('Carnet')} />
              {vue.oeuvresRecentes.length > 0 ? (
                <RangeeOeuvres oeuvres={vue.oeuvresRecentes} onPress={setOeuvreOuverte} />
              ) : (
                <RubriqueVide texte="Les œuvres que tu ajoutes à tes favoris apparaîtront ici." />
              )}

              <EnteteSection titre={libelles.artistes} />
              {vue.artistesFavoris.length > 0 ? (
                <RangeeArtistes artistes={vue.artistesFavoris} parId={parId} onPress={setArtisteOuvert} />
              ) : (
                <RubriqueVide texte="Touche le cœur sur la page d'un artiste pour le retrouver ici." />
              )}

              <EnteteSection titre={libelles.villes} />
              {vue.villesDeCoeur.length > 0 ? (
                <RangeeVilles villes={vue.villesDeCoeur} enPlus={vue.villesEnPlus} />
              ) : (
                <RubriqueVide texte="Les villes de tes œuvres favorites apparaîtront ici." />
              )}
            </View>
          ) : null}

          {onglet === 'visites' && vue.estMoi ? (
            <View collapsable={false} style={styles.apercu}>
                            <HistoriqueVisites visites={visites} onOuvrir={setVisiteOuverte} onNouvelle={() => setChoixDate(true)} />
            </View>
          ) : null}

                    {onglet === 'contenus' ? (
            <View collapsable={false}>
              <EnteteSection titre="À faire" onVoirTout={() => aller('Explorer')} />
              <ContenusProfil repartition={repartitionContenus} onBasculerConsomme={carnet.toggleVeilleConsomme} />
            </View>
          ) : null}

                    {onglet === 'collections' ? (
            <View style={styles.apercu}>
              <CollectionsProfil collections={collections} onOuvrir={setCollectionOuverte} />
            </View>
          ) : null}

                    {onglet === 'actualites' ? (
            <View style={styles.apercu}>
              <ActualitesProfil visites={visites} onOuvrirOeuvre={setOeuvreOuverte} onOuvrirVisite={setVisiteOuverte} />
            </View>
          ) : null}

          {onglet === 'contributions' ? (
            <View style={styles.apercu}>
              <RubriqueVide texte="Bientôt, toutes tes contributions (commentaires sur les œuvres, avis sur les visites) seront réunies ici." />
            </View>
          ) : null}
        </View>
      </ScrollView>

      {couverturePassee ? <View pointerEvents="none" style={[styles.fondBarreEtat, { height: haut }]} /> : null}

      <CollectionModal idCollection={collectionOuverte} onClose={() => setCollectionOuverte(null)} onOuvrirOeuvre={setOeuvreOuverte} />

      <ArtworkDetail
        artwork={oeuvreOuverte}
        onClose={() => setOeuvreOuverte(null)}
        note={oeuvreOuverte ? carnet.notes[oeuvreOuverte.id] ?? 0 : 0}
        onChangeNote={(note) => oeuvreOuverte && carnet.setNote(oeuvreOuverte.id, note)}
        favori={oeuvreOuverte ? carnet.favoris[oeuvreOuverte.id] ?? false : false}
        onToggleFavori={() => oeuvreOuverte && carnet.toggleFavori(oeuvreOuverte.id)}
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
          aller('Accueil', { screen: 'Expositions', params: { expositionId } });
        }}
      />

                  <NouvelleVisite
        visible={choixDate}
        mode="libre"
        onFermer={() => setChoixDate(false)}
        onConfirmer={(choix) => {
          setChoixDate(false);
          void actionsVisites.demarrerLibre(choix).then((v) => setVisiteOuverte(v.id));
        }}
      />

      <VisiteModal idVisite={visiteOuverte} onClose={() => setVisiteOuverte(null)} />

      <ProfilEdition
        visible={edition}
        infos={infos}
        photo={photo}
        onFermer={() => setEdition(false)}
        onEnregistrer={(nouvellesInfos, nouvellePhoto) => {
          enregistrerInfos(nouvellesInfos);
          if (nouvellePhoto !== photo) definirPhoto(nouvellePhoto);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  contenu: { paddingBottom: 24 },
  apercu: { paddingTop: 12 },
  feuille: { marginTop: -RECOUVREMENT_FEUILLE, paddingBottom: 12, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: colors.background },
  fondBarreEtat: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.background },
});
