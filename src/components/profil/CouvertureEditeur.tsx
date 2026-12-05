import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ARTWORKS } from '../../data/artworks.generated';
import { Couverture, POSITION_INITIALE, Position, Taille, borner, deplacer, rectangle, zoomer } from '../../profil/couverture';
import { copierCouverture } from '../../profil/couvertureFichier';
import { storeCouverture, useCouverture, useCouvertureAffichee } from '../../store/couvertureStore';
import { useCarnet } from '../../store/CarnetContext';
import { Artwork } from '../../types/artwork';
import { chercherOeuvres } from '../../visites/visites';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { ArtworkCover } from '../ArtworkCover';
import { RECOUVREMENT_FEUILLE } from '../accueil/BandeauDuJour';
import { HAUTEUR_COUVERTURE } from './EnteteProfil';

type Source = { type: 'oeuvre'; id: string; uri: string } | { type: 'photo'; uri: string; fichier?: string };
type Onglet = 'catalogue' | 'galerie';

const MAX_RESULTATS = 30;

/**
 * Choisir l'image du bandeau du profil (une œuvre du catalogue ou une photo de la galerie), puis la placer et la zoomer dans le cadre,
 * comme une photo de couverture. Le cadre a exactement la taille du bandeau : ce qu'on voit ici est ce qu'on aura sur le profil.
 */
export function CouvertureEditeur({ visible, onFermer }: { visible: boolean; onFermer: () => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const haut = Math.max(insets.top, StatusBar.currentHeight ?? 0);
  const cadre: Taille = useMemo(() => ({ largeur: width, hauteur: haut + HAUTEUR_COUVERTURE }), [width, haut]);
  const { couverture } = useCouverture();
  const affichee = useCouvertureAffichee();
  const { favoris } = useCarnet();

  const [etape, setEtape] = useState<'choix' | 'cadrage'>('choix');
  const [onglet, setOnglet] = useState<Onglet>('catalogue');
  const [saisie, setSaisie] = useState('');
  const [source, setSource] = useState<Source | null>(null);
  const [image, setImage] = useState<Taille | null>(null);
  const [pos, setPos] = useState<Position>(POSITION_INITIALE);
  const [message, setMessage] = useState('');
  const [occupe, setOccupe] = useState(false);
  const posRef = useRef<Position>(POSITION_INITIALE);
  const dernierGlisse = useRef({ x: 0, y: 0 });
  const dernierEcart = useRef(1);

  const appliquer = (p: Position) => {
    posRef.current = p;
    setPos(p);
  };

  // À chaque ouverture : on reprend l'image actuelle pour la replacer, ou on propose d'en choisir une
  useEffect(() => {
    if (!visible) return;
    setSaisie('');
    setMessage('');
    setOccupe(false);
    setOnglet('catalogue');
    if (couverture && affichee) {
      setSource(couverture.type === 'oeuvre' ? { type: 'oeuvre', id: couverture.id, uri: affichee.uri } : { type: 'photo', uri: affichee.uri, fichier: couverture.fichier });
      setImage({ largeur: couverture.largeur, hauteur: couverture.hauteur });
      appliquer({ cx: couverture.cx, cy: couverture.cy, zoom: couverture.zoom });
      setEtape('cadrage');
    } else {
      setSource(null);
      setImage(null);
      appliquer(POSITION_INITIALE);
      setEtape('choix');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const commencerCadrage = (s: Source) => {
    setSource(s);
    setImage(null);
    appliquer(POSITION_INITIALE);
    setMessage('');
    setEtape('cadrage');
  };

  const importer = async () => {
    setMessage('');
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
      if (!r.canceled && r.assets[0]) commencerCadrage({ type: 'photo', uri: r.assets[0].uri });
    } catch {
      setMessage("La galerie n'a pas pu s'ouvrir.");
    }
  };

  const gestes = useMemo(() => {
    const glisser = Gesture.Pan()
      .runOnJS(true)
      .onStart(() => {
        dernierGlisse.current = { x: 0, y: 0 };
      })
      .onUpdate((e: { translationX: number; translationY: number }) => {
        if (!image) return;
        const dx = e.translationX - dernierGlisse.current.x;
        const dy = e.translationY - dernierGlisse.current.y;
        dernierGlisse.current = { x: e.translationX, y: e.translationY };
        appliquer(deplacer(posRef.current, dx, dy, cadre, image));
      });
    const pincer = Gesture.Pinch()
      .runOnJS(true)
      .onStart(() => {
        dernierEcart.current = 1;
      })
      .onUpdate((e: { scale: number }) => {
        if (!image) return;
        const rapport = e.scale / dernierEcart.current;
        dernierEcart.current = e.scale;
        appliquer(zoomer(posRef.current, rapport, cadre, image));
      });
    return Gesture.Simultaneous(glisser, pincer);
  }, [image, cadre]);

  const valider = async () => {
    if (!source || !image || occupe) return;
    setOccupe(true);
    setMessage('');
    try {
      const p = borner(pos, cadre, image);
      let c: Couverture;
      if (source.type === 'oeuvre') c = { type: 'oeuvre', id: source.id, ...image, ...p };
      else c = { type: 'photo', fichier: source.fichier ?? (await copierCouverture(source.uri)), ...image, ...p };
      if (!(await storeCouverture.definir(c))) throw new Error('refusée');
      onFermer();
    } catch {
      setMessage("L'image n'a pas pu être enregistrée. Réessaie.");
    } finally {
      setOccupe(false);
    }
  };

  const avecImage = useMemo(() => ARTWORKS.filter((a) => a.imageUrl), []);
  const resultats: Artwork[] = useMemo(() => (saisie.trim() ? chercherOeuvres(saisie, avecImage, { max: MAX_RESULTATS }) : avecImage.filter((a) => favoris[a.id]).slice(0, MAX_RESULTATS)), [saisie, avecImage, favoris]);

  const rect = image ? rectangle(pos, cadre, image) : null;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onFermer} statusBarTranslucent>
      <GestureHandlerRootView style={styles.fond}>
        <View style={[styles.entete, { paddingTop: haut + 10 }]}>
          <Pressable onPress={etape === 'cadrage' && !couverture ? () => setEtape('choix') : onFermer} hitSlop={10} style={styles.bouton} accessibilityRole="button" accessibilityLabel={etape === 'cadrage' && !couverture ? 'Retour au choix' : 'Fermer'}>
            <Ionicons name={etape === 'cadrage' && !couverture ? 'chevron-back' : 'close'} size={22} color={colors.textPrimary} />
          </Pressable>
          <Text style={styles.titre}>{etape === 'choix' ? 'Image de couverture' : 'Place ton image'}</Text>
          {etape === 'cadrage' ? (
            <Pressable onPress={() => void valider()} disabled={!image || occupe} hitSlop={10} accessibilityRole="button">
              <Text style={[styles.valider, (!image || occupe) && styles.validerInactif]}>Valider</Text>
            </Pressable>
          ) : (
            <View style={styles.bouton} />
          )}
        </View>

        {etape === 'choix' ? (
          <View style={styles.choix}>
            <View style={styles.onglets}>
              <BoutonOnglet libelle="Catalogue" actif={onglet === 'catalogue'} onPress={() => setOnglet('catalogue')} />
              <BoutonOnglet libelle="Ma galerie" actif={onglet === 'galerie'} onPress={() => setOnglet('galerie')} />
            </View>

            {onglet === 'catalogue' ? (
              <View style={styles.catalogue}>
                <View style={styles.recherche}>
                  <Ionicons name="search-outline" size={18} color={colors.textSecondary} />
                  <TextInput style={styles.rechercheChamp} value={saisie} onChangeText={setSaisie} placeholder="Titre de l'œuvre ou artiste" placeholderTextColor={colors.textSecondary} autoCorrect={false} returnKeyType="search" />
                  {saisie ? (
                    <Pressable onPress={() => setSaisie('')} hitSlop={8} accessibilityRole="button" accessibilityLabel="Effacer la recherche">
                      <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
                    </Pressable>
                  ) : null}
                </View>
                <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.liste}>
                  {!saisie.trim() ? <Text style={styles.sousTitre}>{resultats.length > 0 ? 'Tes œuvres enregistrées' : 'Cherche une œuvre par son titre ou son artiste.'}</Text> : resultats.length === 0 ? <Text style={styles.sousTitre}>Aucune œuvre avec une image ne correspond.</Text> : null}
                  {resultats.map((o) => (
                    <Pressable key={o.id} style={styles.ligne} onPress={() => commencerCadrage({ type: 'oeuvre', id: o.id, uri: `${o.imageUrl}?width=1200` })} accessibilityRole="button" accessibilityLabel={`Choisir ${o.titre}`}>
                      <View style={styles.vignette}>
                        <ArtworkCover artwork={o} width={200} />
                      </View>
                      <View style={styles.textes}>
                        <Text style={styles.ligneTitre} numberOfLines={2}>
                          {o.titre}
                        </Text>
                        <Text style={styles.ligneMeta} numberOfLines={1}>
                          {o.artiste}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            ) : (
              <View style={styles.galerie}>
                <Ionicons name="images-outline" size={44} color={colors.textSecondary} />
                <Text style={styles.galerieTexte}>Choisis une photo de ta galerie, puis place-la dans le cadre.</Text>
                <Pressable style={styles.gros} onPress={() => void importer()} accessibilityRole="button">
                  <Ionicons name="image-outline" size={20} color="#FFFFFF" />
                  <Text style={styles.grosTexte}>Ouvrir la galerie</Text>
                </Pressable>
              </View>
            )}
            {message ? <Text style={styles.message}>{message}</Text> : null}
          </View>
        ) : (
          <View style={styles.cadrage}>
            <GestureDetector gesture={gestes}>
              <View style={[styles.cadre, { width: cadre.largeur, height: cadre.hauteur }]}>
                {source && rect ? <Image source={{ uri: source.uri }} style={{ position: 'absolute', left: rect.left, top: rect.top, width: rect.largeur, height: rect.hauteur }} contentFit="fill" cachePolicy="memory-disk" /> : null}
                {source && !image ? (
                  <>
                    <Image source={{ uri: source.uri }} style={styles.chargeur} contentFit="contain" cachePolicy="memory-disk" onLoad={(e: { source: { width: number; height: number } }) => setImage({ largeur: e.source.width, hauteur: e.source.height })} onError={() => setMessage("Cette image n'a pas pu être chargée.")} />
                    <ActivityIndicator color="#FFFFFF" />
                  </>
                ) : null}
                <View style={styles.zoneMasquee} pointerEvents="none" />
              </View>
            </GestureDetector>

            <Text style={styles.aide}>Fais glisser l'image pour la placer, pince avec deux doigts pour zoomer. La zone assombrie, en bas, passe sous la feuille du profil.</Text>
            {message ? <Text style={styles.message}>{message}</Text> : null}

            <View style={styles.actions}>
              <Pressable style={styles.secondaire} onPress={() => setEtape('choix')} accessibilityRole="button">
                <Ionicons name="swap-horizontal-outline" size={18} color={colors.textPrimary} />
                <Text style={styles.secondaireTexte}>Changer d'image</Text>
              </Pressable>
              {couverture ? (
                <Pressable
                  style={styles.secondaire}
                  onPress={async () => {
                    await storeCouverture.retirer();
                    onFermer();
                  }}
                  accessibilityRole="button"
                >
                  <Ionicons name="refresh-outline" size={18} color={colors.textPrimary} />
                  <Text style={styles.secondaireTexte}>Image par défaut</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        )}
      </GestureHandlerRootView>
    </Modal>
  );
}

function BoutonOnglet({ libelle, actif, onPress }: { libelle: string; actif: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.onglet, actif && styles.ongletActif]} onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: actif }}>
      <Text style={[styles.ongletTexte, actif && styles.ongletTexteActif]}>{libelle}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: colors.background },
  entete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  bouton: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  titre: { fontFamily: fonts.uiSemiBold, fontSize: 17, color: colors.textPrimary },
  valider: { fontFamily: fonts.uiSemiBold, fontSize: 16, color: colors.accent },
  validerInactif: { opacity: 0.4 },

  choix: { flex: 1 },
  onglets: { flexDirection: 'row', gap: 8, margin: 20, marginBottom: 12 },
  onglet: { flex: 1, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.stone },
  ongletActif: { backgroundColor: colors.accent },
  ongletTexte: { fontFamily: fonts.uiSemiBold, fontSize: 14, color: colors.textPrimary },
  ongletTexteActif: { color: '#FFFFFF' },
  catalogue: { flex: 1 },
  recherche: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20, paddingHorizontal: 14, height: 46, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  rechercheChamp: { flex: 1, fontFamily: fonts.ui, fontSize: 15, color: colors.textPrimary },
  liste: { padding: 20, paddingBottom: 60, gap: 12 },
  sousTitre: { fontFamily: fonts.uiMedium, fontSize: 13, color: colors.textSecondary },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  vignette: { width: 64, height: 64, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.stone },
  textes: { flex: 1 },
  ligneTitre: { fontFamily: fonts.uiSemiBold, fontSize: 14, lineHeight: 18, color: colors.textPrimary },
  ligneMeta: { marginTop: 2, fontFamily: fonts.ui, fontSize: 13, color: colors.textSecondary },
  galerie: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 40 },
  galerieTexte: { textAlign: 'center', fontFamily: fonts.ui, fontSize: 15, lineHeight: 21, color: colors.textSecondary },
  gros: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 22, height: 48, borderRadius: 24, backgroundColor: colors.accent },
  grosTexte: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: '#FFFFFF' },
  message: { marginHorizontal: 20, marginTop: 10, fontFamily: fonts.ui, fontSize: 13, lineHeight: 18, color: colors.negative },

  cadrage: { flex: 1 },
  cadre: { marginTop: 20, overflow: 'hidden', backgroundColor: '#2A1F24', alignItems: 'center', justifyContent: 'center' },
  chargeur: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  zoneMasquee: { position: 'absolute', left: 0, right: 0, bottom: 0, height: RECOUVREMENT_FEUILLE, backgroundColor: 'rgba(0,0,0,0.4)' },
  aide: { marginHorizontal: 20, marginTop: 14, fontFamily: fonts.ui, fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginHorizontal: 20, marginTop: 20 },
  secondaire: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, height: 42, borderRadius: 21, backgroundColor: colors.stone },
  secondaireTexte: { fontFamily: fonts.uiMedium, fontSize: 14, color: colors.textPrimary },
});
