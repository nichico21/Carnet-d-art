import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Keyboard, Modal, PanResponder, Pressable, ScrollView, StatusBar, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useNavigation } from '@react-navigation/native';
import { ARTISTES } from '../data/artistes.generated';
import { MUSEES } from '../data/musees.generated';
import { Artiste } from '../types/artiste';
import { Artwork } from '../types/artwork';
import { Musee } from '../types/musee';
import { ContenuVeille } from '../types/veille';
import { champ, trouverFiche } from '../oeuvres/liens';
import { demanderFiltreCatalogue } from '../store/filtreCatalogue';
import { useCarnet } from '../store/CarnetContext';
import { CustomTabBar } from '../navigation/CustomTabBar';
import { colors } from '../theme/colors';
import { fonts } from '../theme/typography';
import { ZoomableImage } from './ZoomableImage';
import { ContenuDetail } from './veille/ContenuDetail';
import { LigneIdentite } from './oeuvre/Avatar';
import { APropos } from './oeuvre/APropos';
import { ContributionVolet } from './oeuvre/ContributionVolet';
import { BoutiqueVolet, ContenuLieVolet, OeuvresLieesVolet } from './oeuvre/LiensVolets';
import { collectionsDeLOeuvre } from '../collections/collections';
import { storeCollections, useCollections } from '../store/collections';
import { RangerDansCollection } from './collections/RangerDansCollection';

// ArtisteDetail et MuseeDetail ouvrent eux-mêmes des fiches d'œuvres : on les charge au moment de l'affichage, et non à l'import,
// pour éviter une dépendance circulaire entre les fichiers (le type de `require` est déclaré ici pour ne rien supposer du projet).
declare const require: (chemin: string) => unknown;
const composantArtiste = () => (require('./artistes/ArtisteDetail') as typeof import('./artistes/ArtisteDetail')).ArtisteDetail;
const composantMusee = () => (require('./musees/MuseeDetail') as typeof import('./musees/MuseeDetail')).MuseeDetail;

const ONGLETS = ['À propos', 'Contribution', 'Œuvres liées', 'Contenu lié', 'Boutique'] as const;
type Onglet = (typeof ONGLETS)[number];

/** Hauteur de l'image en haut de la fiche, en points (barre d'état comprise) : le réglage à changer pour une image plus ou moins haute. */
const HAUTEUR_IMAGE = 340;

interface Props {
  artwork: Artwork | null;
  onClose: () => void;
  note: number;
  onChangeNote: (note: number) => void;
  favori: boolean;
  onToggleFavori: () => void;
  onNavigateTab: (tab: string) => void;
  onOuvrirBoutique: (artworkId: string) => void;
  /** La liste dans laquelle on parcourt les œuvres (celle du catalogue) : si elle est donnée, on passe à l'œuvre suivante ou précédente en balayant la fiche. */
  liste?: readonly Artwork[];
  onChangerOeuvre?: (oeuvre: Artwork) => void;
}

/** Distance (en points) à partir de laquelle un balayage de la fiche change d'œuvre. */
const SEUIL_BALAYAGE = 70;

export function ArtworkDetail({ artwork, onClose, note, onChangeNote, favori, onToggleFavori, onNavigateTab, onOuvrirBoutique, liste, onChangerOeuvre }: Props) {
  const navigation = useNavigation();
  const { notes, favoris, setNote, toggleFavori, setVeilleDerniereConsultation } = useCarnet();
  const [onglet, setOnglet] = useState<Onglet>('À propos');
  // Les fiches que celle-ci peut ouvrir par-dessus elle : un artiste, un musée, une œuvre liée, un contenu de la Veille
  const [artisteOuvert, setArtisteOuvert] = useState<Artiste | null>(null);
  const [museeOuvert, setMuseeOuvert] = useState<Musee | null>(null);
  const [oeuvreLiee, setOeuvreLiee] = useState<Artwork | null>(null);
  const [contenuOuvert, setContenuOuvert] = useState<ContenuVeille | null>(null);
    const [rangement, setRangement] = useState(false);
  const { collections } = useCollections();  
  const [clavier, setClavier] = useState(0);
  // Pour que changer de volet ne ramène pas en haut de page : la hauteur visible de la page et celle de la rangée des volets
  const [hauteurVue, setHauteurVue] = useState(0);
  const [hauteurOnglets, setHauteurOnglets] = useState(0);
  const defileur = useRef<ScrollView>(null);
  const yVolet = useRef(0);
  const ArtisteDetail = composantArtiste();
  const MuseeDetail = composantMusee();

  // Balayer la fiche vers la gauche ouvre l'œuvre suivante de la liste, vers la droite la précédente.
  // Les deux rangées qui défilent horizontalement (les volets, les pastilles des œuvres liées) gardent leur propre défilement.
  const { width: largeurEcran } = useWindowDimensions();
  const glisse = useRef(new Animated.Value(0)).current;
  const zoneHorizontale = useRef(false);
  const largeurRef = useRef(largeurEcran);
  largeurRef.current = largeurEcran;
  const voisines = useMemo(() => {
    const aucune = { precedente: null as Artwork | null, suivante: null as Artwork | null };
    if (!artwork || !liste) return aucune;
    const i = liste.findIndex((a) => a.id === artwork.id);
    if (i < 0) return aucune;
    return { precedente: liste[i - 1] ?? null, suivante: liste[i + 1] ?? null };
  }, [artwork, liste]);
  const voisinesRef = useRef(voisines);
  voisinesRef.current = voisines;
  const changerRef = useRef(onChangerOeuvre);
  changerRef.current = onChangerOeuvre;
  const revenir = () => Animated.spring(glisse, { toValue: 0, useNativeDriver: true }).start();
  const balayage = useRef(
    PanResponder.create({
      onStartShouldSetPanResponderCapture: () => {
        zoneHorizontale.current = false;
        return false;
      },
      onMoveShouldSetPanResponderCapture: (_e, g) =>
        !!changerRef.current && !zoneHorizontale.current && Math.abs(g.dx) > 16 && Math.abs(g.dx) > 2 * Math.abs(g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_e, g) => {
        const v = voisinesRef.current;
        const possible = g.dx < 0 ? v.suivante : v.precedente;
        glisse.setValue(possible ? g.dx : g.dx * 0.25);
      },
      onPanResponderRelease: (_e, g) => {
        const v = voisinesRef.current;
        const assez = Math.abs(g.dx) > SEUIL_BALAYAGE || (Math.abs(g.vx) > 0.6 && Math.abs(g.dx) > 30);
        const vers = g.dx < 0 ? 1 : -1; // 1 : on va à la suivante, la fiche sort par la gauche
        const cible = !assez ? null : vers === 1 ? v.suivante : v.precedente;
        if (!cible || !changerRef.current) {
          revenir();
          return;
        }
        // la fiche sort, la nouvelle entre par le côté opposé
        Animated.timing(glisse, { toValue: -vers * largeurRef.current, duration: 120, useNativeDriver: true }).start(() => {
          changerRef.current?.(cible);
          glisse.setValue(vers * largeurRef.current);
          Animated.timing(glisse, { toValue: 0, duration: 170, useNativeDriver: true }).start();
        });
      },
      onPanResponderTerminate: () => revenir(),
    }),
  ).current;

  // À chaque nouvelle œuvre : on repart de « À propos », en haut de page, sans fiche ouverte par-dessus
  const idOeuvre = artwork?.id;
  useEffect(() => {
    setOnglet('À propos');
    setArtisteOuvert(null);
    setMuseeOuvert(null);
    setOeuvreLiee(null);
        setContenuOuvert(null);
    setRangement(false);
    defileur.current?.scrollTo({ y: 0, animated: false });
  }, [idOeuvre]);

  // La hauteur du clavier, pour pouvoir faire défiler un champ de saisie au-dessus de lui
  useEffect(() => {
    const ouvre = Keyboard.addListener('keyboardDidShow', (e) => setClavier(e.endCoordinates.height));
    const ferme = Keyboard.addListener('keyboardDidHide', () => setClavier(0));
    return () => {
      ouvre.remove();
      ferme.remove();
    };
  }, []);

  // L'artiste et le musée de l'œuvre, s'ils ont une fiche publiée (retrouvés par les noms utilisés dans le catalogue)
  const fiches = useMemo(() => {
    if (!artwork) return { artiste: undefined, musee: undefined };
    const noms = (f: unknown) => [champ<string>(f, 'nom'), ...(champ<string[]>(f, 'nomsCatalogue') ?? [])];
    return {
      artiste: trouverFiche<Artiste>(ARTISTES, artwork.artiste, noms),
      musee: trouverFiche<Musee>(MUSEES, artwork.lieuConservation, noms),
    };
  }, [artwork]);

  const ouvrirArtiste = () => {
    if (!artwork) return;
    if (fiches.artiste) setArtisteOuvert(fiches.artiste);
    else {
      demanderFiltreCatalogue({ artiste: artwork.artiste });
      onNavigateTab('Carnet');
    }
  };
  const ouvrirMusee = () => {
    if (!artwork) return;
    if (fiches.musee) setMuseeOuvert(fiches.musee);
    else {
      demanderFiltreCatalogue({ musee: artwork.lieuConservation });
      onNavigateTab('Carnet');
    }
  };
  const ouvrirExposition = (expositionId: string) => {
    setArtisteOuvert(null);
    setMuseeOuvert(null);
    onClose();
    (navigation.navigate as (nom: string, params?: object) => void)('Accueil', { screen: 'Expositions', params: { expositionId } });
  };
    const idsCollections = artwork ? collectionsDeLOeuvre(collections, artwork.id) : [];
  const basculerFavori = () => {
    // en retirant l'œuvre des favoris, on la sort aussi de ses collections
    if (artwork && favori) idsCollections.forEach((id) => void storeCollections.retirerOeuvre(id, artwork.id));
    onToggleFavori();
  };
  const ouvrirContenu = (contenu: ContenuVeille) => {
    setVeilleDerniereConsultation(contenu.id);
    setContenuOuvert(contenu);
  };
  // Un champ de saisie du volet « Contribution » prend le focus : on remonte son bloc en haut de l'écran, au-dessus du clavier
  const remonterVers = (yBloc: number) => {
    setTimeout(() => defileur.current?.scrollTo({ y: Math.max(0, yVolet.current + yBloc - 12), animated: true }), 300);
  };

  const volet = (a: Artwork) => {
    switch (onglet) {
      case 'À propos':
        return <APropos key={a.id} artwork={a} />;
      case 'Contribution':
        return <ContributionVolet key={a.id} artwork={a} note={note} onChangeNote={onChangeNote} onFocusBloc={remonterVers} />;
      case 'Œuvres liées':
        return <OeuvresLieesVolet key={a.id} artwork={a} onOuvrir={setOeuvreLiee} onToucherRangee={() => (zoneHorizontale.current = true)} />;
      case 'Contenu lié':
        return <ContenuLieVolet artwork={a} onOuvrir={ouvrirContenu} />;
      default:
        return <BoutiqueVolet artwork={a} onOuvrir={() => onOuvrirBoutique(a.id)} />;
    }
  };

  return (
    <Modal visible={artwork !== null} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      {artwork && (
        <View style={styles.container}>
          <Animated.View style={{ flex: 1, transform: [{ translateX: glisse }] }} {...balayage.panHandlers}>
            <ScrollView ref={defileur} bounces={false} keyboardShouldPersistTaps="handled" onLayout={(e) => setHauteurVue(e.nativeEvent.layout.height)} contentContainerStyle={{ paddingBottom: 32 + clavier }}>
            <Hero artwork={artwork} onClose={onClose} favori={favori} onToggleFavori={basculerFavori} nbCollections={idsCollections.length} onRanger={() => setRangement(true)} />
            <Entete artwork={artwork} imageArtiste={champ<string>(fiches.artiste, 'imageUrl')} imageMusee={champ<string>(fiches.musee, 'imageUrl')} onArtiste={ouvrirArtiste} onMusee={ouvrirMusee} />
                        <View onLayout={(e) => setHauteurOnglets(e.nativeEvent.layout.height)}>
              <Onglets actif={onglet} onChange={setOnglet} onToucher={() => (zoneHorizontale.current = true)} />
            </View>
                        <View style={{ minHeight: Math.max(0, hauteurVue - hauteurOnglets) }} onLayout={(e) => (yVolet.current = e.nativeEvent.layout.y)}>
              {volet(artwork)}
            </View>
            </ScrollView>
          </Animated.View>

          <CustomTabBar
            active="Carnet"
            onPress={(tab) => {
              if (tab !== 'Carnet') onNavigateTab(tab);
            }}
          />

          <ArtisteDetail artiste={artisteOuvert} onClose={() => setArtisteOuvert(null)} onOuvrirExposition={(expositionId) => ouvrirExposition(expositionId)} />
          <MuseeDetail musee={museeOuvert} onClose={() => setMuseeOuvert(null)} onOuvrirExposition={(expositionId) => ouvrirExposition(expositionId)} />
          <ArtworkDetail
            artwork={oeuvreLiee}
            onClose={() => setOeuvreLiee(null)}
            note={oeuvreLiee ? notes[oeuvreLiee.id] ?? 0 : 0}
            onChangeNote={(n) => oeuvreLiee && setNote(oeuvreLiee.id, n)}
            favori={oeuvreLiee ? favoris[oeuvreLiee.id] ?? false : false}
            onToggleFavori={() => oeuvreLiee && toggleFavori(oeuvreLiee.id)}
            onNavigateTab={onNavigateTab}
            onOuvrirBoutique={onOuvrirBoutique}
          />
          <ContenuDetail contenu={contenuOuvert} onClose={() => setContenuOuvert(null)} />
                      <RangerDansCollection visible={rangement} idOeuvre={artwork.id} onFermer={() => setRangement(false)} />
        </View>
      )}
    </Modal>
  );
}

/** L'image de l'œuvre, rien d'autre : les boutons en haut, le cœur en bas à droite, et un toucher pour la voir en plein écran. */
function Hero({ artwork, onClose, favori, onToggleFavori, nbCollections, onRanger }: { artwork: Artwork; onClose: () => void; favori: boolean; onToggleFavori: () => void; nbCollections: number; onRanger: () => void }) {
  const insets = useSafeAreaInsets();
  // Dans une fenêtre Android, la valeur de la bibliothèque peut être trop petite :
  // on prend le plus grand de deux nombres (la sienne et la hauteur de la barre d'état)
  const haut = Math.max(insets.top, StatusBar.currentHeight ?? 0);
  const [tentative, setTentative] = useState(0);
  const [echecDefinitif, setEchecDefinitif] = useState(false);
  const [pleinEcran, setPleinEcran] = useState(false);
  const uri = artwork.imageUrl ? `${artwork.imageUrl}?width=1200` : undefined;

  return (
    <View style={styles.hero}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => uri && !echecDefinitif && setPleinEcran(true)}>
        {uri && !echecDefinitif ? (
          <Image
            key={tentative}
            source={{ uri }}
            placeholder={{ uri: artwork.imageUrl ? `${artwork.imageUrl}?width=500` : undefined }}
            placeholderContentFit="cover"
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            cachePolicy="memory-disk"
            onError={() => {
              if (tentative < 2) {
                setTimeout(() => setTentative((t) => t + 1), 1500 * (tentative + 1));
              } else {
                setEchecDefinitif(true);
              }
            }}
          />
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.border }]} />
        )}
      </Pressable>
      <LinearGradient colors={['rgba(0,0,0,0.4)', 'transparent']} style={styles.voileHaut} pointerEvents="none" />

      <View style={[styles.heroTopBar, { paddingTop: haut + 8 }]}>
        <Pressable style={styles.iconButton} onPress={onClose} accessibilityRole="button" accessibilityLabel="Retour">
          <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
        </Pressable>
        <View style={styles.heroTopBarRight}>
          <Pressable style={styles.iconButton}>
            <Ionicons name="share-outline" size={19} color="#FFFFFF" />
          </Pressable>
          <Pressable style={styles.iconButton}>
            <Ionicons name="ellipsis-horizontal" size={19} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>

            {favori ? (
        <Pressable style={styles.collectionBouton} onPress={onRanger} accessibilityRole="button" accessibilityLabel="Ajouter à une collection">
          <Ionicons name={nbCollections > 0 ? 'bookmark' : 'bookmark-outline'} size={20} color={nbCollections > 0 ? colors.accent : colors.textPrimary} />
        </Pressable>
      ) : null}

      <Pressable style={styles.favoriButton} onPress={onToggleFavori} accessibilityRole="button" accessibilityLabel={favori ? 'Retirer des favoris' : 'Ajouter aux favoris'}>
        <Ionicons name={favori ? 'heart' : 'heart-outline'} size={20} color={favori ? colors.negative : colors.textPrimary} />
      </Pressable>

      <Modal visible={pleinEcran} transparent animationType="fade" onRequestClose={() => setPleinEcran(false)}>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <Pressable style={styles.viewerBackdrop} onPress={() => setPleinEcran(false)}>
            {uri && <ZoomableImage uri={uri} />}
            <Pressable style={[styles.viewerClose, { top: haut + 12 }]} onPress={() => setPleinEcran(false)}>
              <Ionicons name="close" size={24} color="#FFFFFF" />
            </Pressable>
          </Pressable>
        </GestureHandlerRootView>
      </Modal>
    </View>
  );
}

/** Sous l'image : le titre, la date, la technique et les dimensions, puis l'artiste et le musée, cliquables, avec leur photo. */
function Entete({
  artwork,
  imageArtiste,
  imageMusee,
  onArtiste,
  onMusee,
}: {
  artwork: Artwork;
  imageArtiste?: string;
  imageMusee?: string;
  onArtiste: () => void;
  onMusee: () => void;
}) {
    const details = [artwork.annee, artwork.technique, artwork.dimensions].filter(Boolean).join(' • ');
  return (
    <View style={styles.entete}>
      <Text style={styles.titre}>{artwork.titre}</Text>
            {details ? <Text style={styles.details}>{details}</Text> : null}
      <View style={styles.identites}>
        <LigneIdentite uri={imageArtiste} nom={artwork.artiste} detail={artwork.artisteAnnees} onPress={onArtiste} libelle={`Voir ${artwork.artiste}`} />
        <LigneIdentite uri={imageMusee} nom={artwork.lieuConservation} detail={artwork.ville} onPress={onMusee} libelle={`Voir ${artwork.lieuConservation}`} />
      </View>
    </View>
  );
}

/** Les cinq volets : une rangée de titres, soulignés en rouge pour le volet ouvert ; elle défile si l'écran est trop étroit. */
function Onglets({ actif, onChange, onToucher }: { actif: Onglet; onChange: (onglet: Onglet) => void; onToucher: () => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} onTouchStart={onToucher} style={styles.ongletsScroll} contentContainerStyle={styles.ongletsRow}>
      {ONGLETS.map((o) => (
        <Pressable key={o} onPress={() => onChange(o)} style={styles.ongletItem} accessibilityRole="tab" accessibilityState={{ selected: o === actif }}>
          <Text style={[styles.ongletText, o === actif && styles.ongletTextActif]}>{o}</Text>
          {o === actif ? <View style={styles.ongletTrait} /> : null}
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  hero: { height: HAUTEUR_IMAGE, backgroundColor: colors.border },
  voileHaut: { position: 'absolute', top: 0, left: 0, right: 0, height: 120 },
  heroTopBar: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12 },
  heroTopBarRight: { flexDirection: 'row', gap: 8 },
  iconButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  favoriButton: { position: 'absolute', right: 16, bottom: 14, width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
    collectionBouton: { position: 'absolute', right: 64, bottom: 14, width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  viewerBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', alignItems: 'center', justifyContent: 'center' },
  viewerClose: { position: 'absolute', right: 16, width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  entete: { paddingHorizontal: 20, paddingTop: 12 },
  titre: { fontFamily: fonts.display, fontSize: 30, lineHeight: 33, color: colors.textPrimary },
    details: { marginTop: 6, fontFamily: fonts.uiMedium, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  identites: { marginTop: 10, gap: 5 },
  ongletsScroll: { flexGrow: 0, marginTop: 13, borderBottomWidth: 1, borderBottomColor: colors.border },
  ongletsRow: { paddingHorizontal: 20, gap: 22 },
  ongletItem: { paddingBottom: 10 },
  ongletText: { fontFamily: fonts.display, fontSize: 18, color: colors.textSecondary },
  ongletTextActif: { color: colors.accent },
  ongletTrait: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, borderRadius: 1, backgroundColor: colors.accent },
});
