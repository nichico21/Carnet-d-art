import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StatusBar, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { indexerOeuvres, oeuvreDeRepli } from '../../artistes/artistes';
import { ARTISTES } from '../../data/artistes.generated';
import { ARTWORKS } from '../../data/artworks.generated';
import { CONTENUS_VEILLE } from '../../data/veille.generated';
import { artistesDuMouvement, contenusDuMouvement, ficheDe, libellePeriode, oeuvresDesArtistes, oeuvresDuMouvement } from '../../mouvements/mouvements';
import { formaterNombre, largeurVignette } from '../../musees/musees';
import { CustomTabBar } from '../../navigation/CustomTabBar';
import { construireRangees } from '../../oeuvres/rangees';
import { useCarnet } from '../../store/CarnetContext';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { Artiste } from '../../types/artiste';
import { Artwork } from '../../types/artwork';
import { ContenuVeille } from '../../types/veille';
import { hauteurBandeau } from '../../veille/affichage';
import { ArtworkCover } from '../ArtworkCover';
import { ArtworkDetail } from '../ArtworkDetail';
import { OngletsFiche } from '../OngletsFiche';
import { ECART_GRILLE, RangeeOeuvres } from '../RangeeOeuvres';
import { ArtisteDetail } from '../artistes/ArtisteDetail';
import { COLONNES_ARTISTES, ECART_ARTISTES, MARGE_ARTISTES, VignetteArtiste } from '../artistes/VignetteArtiste';
import { InvitationBoutique } from '../oeuvre/LiensVolets';
import { AjoutListItem } from '../veille/AjoutListItem';
import { ContenuDetail } from '../veille/ContenuDetail';

const ONGLETS = ['En bref', 'Description détaillée', 'Œuvres liées', 'Artistes liés', 'Contenus liés', 'Boutique'] as const;
type Onglet = (typeof ONGLETS)[number];

const MARGE = 20;
const HAUTEUR_RANGEE = 140;
const FOND = '#171513';
const DEGRADE = ['rgba(10,8,6,0.35)', 'rgba(10,8,6,0.05)', 'rgba(10,8,6,0.8)'] as const;
const POINTS = [0, 0.4, 1] as const;

interface Props {
  mouvement: string | null;
  onClose: () => void;
  /** Nombre d'œuvres du catalogue classées dans ce mouvement. */
  nombre: number;
  /** Montre ces œuvres dans l'onglet Œuvres du catalogue. */
  onVoirCatalogue: (mouvement: string) => void;
}

/** La fiche d'un mouvement : un bandeau de la hauteur de celui de la Veille, puis six volets. */
export function MouvementDetail({ mouvement, onClose, nombre, onVoirCatalogue }: Props) {
  const navigation = useNavigation();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const haut = Math.max(insets.top, StatusBar.currentHeight ?? 0);
  const { notes, favoris, setNote, toggleFavori, setVeilleDerniereConsultation } = useCarnet();
  const [onglet, setOnglet] = useState<Onglet>('En bref');
  const [oeuvreOuverte, setOeuvreOuverte] = useState<Artwork | null>(null);
  const [artisteOuvert, setArtisteOuvert] = useState<Artiste | null>(null);
  const [contenuOuvert, setContenuOuvert] = useState<ContenuVeille | null>(null);
  // Pour que changer de volet ne ramène pas en haut de page
  const [hauteurVue, setHauteurVue] = useState(0);
  const [hauteurOnglets, setHauteurOnglets] = useState(0);

  useEffect(() => setOnglet('En bref'), [mouvement]);

  const parId = useMemo(() => indexerOeuvres(ARTWORKS), []);
  const liens = useMemo(() => {
    if (!mouvement) return null;
    const artistes = artistesDuMouvement(mouvement, ARTISTES);
    const oeuvres = oeuvresDuMouvement(mouvement, ARTWORKS);
    return { artistes, oeuvres, desArtistes: oeuvresDesArtistes(artistes, parId, oeuvres), contenus: contenusDuMouvement(mouvement, CONTENUS_VEILLE) };
  }, [mouvement, parId]);

  if (!mouvement || !liens) return null;

  const fiche = ficheDe(mouvement);
  const periode = libellePeriode(fiche);
  const illustration = fiche.illustration ? parId.get(fiche.illustration) : undefined;

  const allerA = (ecran: string, params?: object) => {
    setOeuvreOuverte(null);
    setArtisteOuvert(null);
    onClose();
    (navigation.navigate as (nom: string, params?: object) => void)(ecran, params);
  };

  const reperes = [
    { libelle: 'Période', valeur: periode },
    { libelle: 'Foyers', valeur: fiche.foyers },
    { libelle: 'Artistes', valeur: liens.artistes.slice(0, 4).map((a) => a.nom).join(', ') },
    { libelle: 'Au catalogue', valeur: nombre > 0 ? `${formaterNombre(nombre)} ${nombre > 1 ? 'œuvres classées' : 'œuvre classée'}` : null },
  ].filter((r) => r.valeur);

  const grilleOeuvres = (titre: string, liste: Artwork[]) =>
    liste.length > 0 ? (
      <View style={styles.groupe}>
        <Text style={styles.titreGroupe}>{titre}</Text>
        {construireRangees(liste, { largeur: width - 2 * MARGE, ecart: ECART_GRILLE, hauteurCible: HAUTEUR_RANGEE }).map((r) => (
          <RangeeOeuvres key={r.key} rangee={r} ecart={ECART_GRILLE} onPressItem={setOeuvreOuverte} />
        ))}
      </View>
    ) : null;

  const volet = () => {
    switch (onglet) {
      case 'En bref':
        return (
          <View style={styles.volet}>
            {fiche.resume ? <Text style={styles.resume}>{fiche.resume}</Text> : null}
            {reperes.map((r, i) => (
              <View key={r.libelle} style={[styles.repere, i > 0 ? styles.repereSepare : null]}>
                <Text style={styles.repereLibelle}>{r.libelle}</Text>
                <Text style={styles.repereValeur}>{r.valeur}</Text>
              </View>
            ))}
          </View>
        );
      case 'Description détaillée':
        return (
          <View style={styles.volet}>
            {fiche.description ? (
              fiche.description.map((p, i) => (
                <Text key={i} style={styles.paragraphe}>
                  {p}
                </Text>
              ))
            ) : (
              <Text style={styles.vide}>Pas encore de contenu pour cette rubrique.</Text>
            )}
          </View>
        );
      case 'Œuvres liées':
        return (
          <View style={styles.volet}>
            {grilleOeuvres('Du mouvement', liens.oeuvres)}
            {nombre > 0 ? (
              <Pressable style={styles.versCatalogue} onPress={() => onVoirCatalogue(mouvement)} accessibilityRole="button">
                <Text style={styles.versCatalogueTexte}>Voir dans le catalogue</Text>
                <Ionicons name="arrow-forward" size={16} color={colors.accent} />
              </Pressable>
            ) : null}
            {grilleOeuvres('Par ses artistes', liens.desArtistes)}
            {liens.oeuvres.length + liens.desArtistes.length === 0 ? <Text style={styles.vide}>Aucune œuvre liée pour l'instant.</Text> : null}
          </View>
        );
      case 'Artistes liés': {
        if (liens.artistes.length === 0) return <Text style={[styles.volet, styles.vide]}>Aucun artiste lié pour l'instant.</Text>;
        const largeur = largeurVignette(width, COLONNES_ARTISTES, MARGE_ARTISTES, ECART_ARTISTES);
        return (
          <View style={styles.artistes}>
            {liens.artistes.map((a) => (
              <VignetteArtiste key={a.id} artiste={a} oeuvre={oeuvreDeRepli(a, parId)} largeur={largeur} onPress={() => setArtisteOuvert(a)} />
            ))}
          </View>
        );
      }
      case 'Contenus liés':
        return (
          <View style={styles.volet}>
            {liens.contenus.length === 0 ? <Text style={styles.vide}>Aucun contenu lié pour l'instant.</Text> : null}
            {liens.contenus.map((c) => (
              <AjoutListItem
                key={c.id}
                contenu={c}
                onPress={() => {
                  setVeilleDerniereConsultation(c.id);
                  setContenuOuvert(c);
                }}
              />
            ))}
          </View>
        );
      default:
        return (
          <InvitationBoutique
            description={`Livres, affiches, objets… une sélection pour prolonger la découverte : ${mouvement}.`}
            onOuvrir={() => allerA('Boutique', illustration ? { artworkId: illustration.id } : undefined)}
          />
        );
    }
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.conteneur}>
        <ScrollView key={mouvement} bounces={false} showsVerticalScrollIndicator={false} onLayout={(e) => setHauteurVue(e.nativeEvent.layout.height)} contentContainerStyle={styles.contenu}>
          <View style={[styles.bandeau, { height: hauteurBandeau(width) }]}>
            {illustration ? (
              <View style={StyleSheet.absoluteFill}>
                <ArtworkCover artwork={illustration} width={1200} apercu />
              </View>
            ) : null}
            <LinearGradient colors={DEGRADE} locations={POINTS} style={StyleSheet.absoluteFill} pointerEvents="none" />
            <Pressable style={[styles.retour, { top: haut + 8 }]} onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="Retour">
              <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
            </Pressable>
            <View style={styles.titres}>
              <Text style={styles.titre} numberOfLines={3}>{mouvement}</Text>
              {periode ? <Text style={styles.periode}>{periode}</Text> : null}
            </View>
          </View>

          <View onLayout={(e) => setHauteurOnglets(e.nativeEvent.layout.height)}>
            <OngletsFiche onglets={ONGLETS} actif={onglet} onChange={setOnglet} />
          </View>
          <View style={{ minHeight: Math.max(0, hauteurVue - hauteurOnglets) }}>{volet()}</View>
        </ScrollView>

        <CustomTabBar
          active="Carnet"
          onPress={(tab) => {
            if (tab === 'Carnet') onClose();
            else allerA(tab);
          }}
        />

        <ArtworkDetail
          artwork={oeuvreOuverte}
          onClose={() => setOeuvreOuverte(null)}
          note={oeuvreOuverte ? notes[oeuvreOuverte.id] ?? 0 : 0}
          onChangeNote={(n) => oeuvreOuverte && setNote(oeuvreOuverte.id, n)}
          favori={oeuvreOuverte ? favoris[oeuvreOuverte.id] ?? false : false}
          onToggleFavori={() => oeuvreOuverte && toggleFavori(oeuvreOuverte.id)}
          onNavigateTab={(tab) => allerA(tab)}
          onOuvrirBoutique={(artworkId) => allerA('Boutique', { artworkId })}
        />
        <ArtisteDetail
          artiste={artisteOuvert}
          onClose={() => setArtisteOuvert(null)}
          onOuvrirExposition={(expositionId) => allerA('Accueil', { screen: 'Expositions', params: { expositionId } })}
        />
        <ContenuDetail contenu={contenuOuvert} onClose={() => setContenuOuvert(null)} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  conteneur: { flex: 1, backgroundColor: colors.surface },
  contenu: { paddingBottom: 32 },
  bandeau: { justifyContent: 'flex-end', backgroundColor: FOND },
  retour: { position: 'absolute', left: 12, width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  titres: { paddingHorizontal: MARGE, paddingBottom: 22 },
  titre: { fontFamily: fonts.display, fontSize: 34, lineHeight: 37, color: '#FFFFFF' },
  periode: { marginTop: 6, fontFamily: fonts.uiMedium, fontSize: 14, color: 'rgba(255,255,255,0.88)' },

  volet: { paddingHorizontal: MARGE, paddingTop: 16 },
  resume: { marginBottom: 10, fontFamily: fonts.displayMedium, fontSize: 20, lineHeight: 27, color: colors.textPrimary },
  repere: { flexDirection: 'row', gap: 12, paddingVertical: 13 },
  repereSepare: { borderTopWidth: 1, borderTopColor: colors.border },
  repereLibelle: { width: 96, fontFamily: fonts.ui, fontSize: 13, lineHeight: 20, color: colors.textSecondary },
  repereValeur: { flex: 1, fontFamily: fonts.uiMedium, fontSize: 14.5, lineHeight: 20, color: colors.textPrimary },
  paragraphe: { marginBottom: 14, fontFamily: fonts.ui, fontSize: 15, lineHeight: 23, color: colors.textPrimary },
  vide: { fontFamily: fonts.ui, fontSize: 15, lineHeight: 22, color: colors.textSecondary },
  groupe: { marginBottom: 18 },
  titreGroupe: { marginBottom: 10, fontFamily: fonts.display, fontSize: 21, color: colors.textPrimary },
  versCatalogue: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: -8, marginBottom: 22, paddingVertical: 6 },
  versCatalogueTexte: { fontFamily: fonts.uiSemiBold, fontSize: 13.5, color: colors.accent },
  artistes: { flexDirection: 'row', flexWrap: 'wrap', gap: ECART_ARTISTES, paddingHorizontal: MARGE_ARTISTES, paddingTop: 16 },
});
