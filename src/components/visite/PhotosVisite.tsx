import React, { useEffect, useRef, useState } from 'react';
import { Alert, FlatList, Keyboard, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ZoomableImage } from '../ZoomableImage';
import { LONGUEUR_MAX_ECRITEAU, PhotoVisite } from '../../visites/visites';
import { uriPhoto } from '../../visites/photos';
import { ResultatLecture, SourceLecture, ajouterAuTexte, messageErreur } from '../../visites/ocrCore';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';

/** Une rangée de petites photos, à faire défiler ; toucher une photo l'ouvre. */
export function MiniaturesPhotos({ photos, onOuvrir }: { photos: readonly PhotoVisite[]; onOuvrir: (photo: PhotoVisite) => void }) {
  if (photos.length === 0) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rangeeFixe} contentContainerStyle={styles.rangee}>
      {photos.map((p) => (
        <Pressable key={p.id} onPress={() => onOuvrir(p)} accessibilityRole="imagebutton" accessibilityLabel={p.ecriteau ? 'Voir la photo et son écriteau' : 'Voir la photo'}>
          <Image source={{ uri: uriPhoto(p.fichier) }} style={styles.miniature} contentFit="cover" cachePolicy="memory-disk" />
          {p.ecriteau ? <BadgeEcriteau /> : null}
        </Pressable>
      ))}
    </ScrollView>
  );
}

/** Toutes les photos de la visite en mosaïque, trois par ligne. */
export function MosaiquePhotos({ photos, marge, onOuvrir }: { photos: readonly PhotoVisite[]; marge: number; onOuvrir: (photo: PhotoVisite) => void }) {
  const { width } = useWindowDimensions();
  const ecart = 3;
  const cote = Math.floor((width - 2 * marge - 2 * ecart) / 3);
  if (photos.length === 0) return null;
  return (
    <View style={styles.mosaique}>
      {photos.map((p) => (
        <Pressable key={p.id} onPress={() => onOuvrir(p)} accessibilityRole="imagebutton" accessibilityLabel={p.ecriteau ? 'Voir la photo et son écriteau' : 'Voir la photo'}>
          <Image source={{ uri: uriPhoto(p.fichier) }} style={{ width: cote, height: cote }} contentFit="cover" cachePolicy="memory-disk" />
          {p.ecriteau ? <BadgeEcriteau /> : null}
        </Pressable>
      ))}
    </View>
  );
}

/** Un bouton de lecture : « Photographier », « Galerie » ou « Cette photo ». */
function PastilleLecture({ icone, libelle, desactive, onPress }: { icone: 'camera-outline' | 'images-outline' | 'scan-outline'; libelle: string; desactive: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.pastille, desactive ? styles.inactif : null]} onPress={onPress} disabled={desactive} accessibilityRole="button" accessibilityLabel={`Lire l'écriteau : ${libelle}`}>
      <Ionicons name={icone} size={16} color="#FFFFFF" />
      <Text style={styles.pastilleTexte}>{libelle}</Text>
    </Pressable>
  );
}

/** Petite pastille posée sur une vignette dont la photo a un écriteau. */
function BadgeEcriteau() {
  return (
    <View style={styles.badge}>
      <Ionicons name="document-text-outline" size={13} color="#FFFFFF" />
    </View>
  );
}

/**
 * Les photos en grand, qu'on fait défiler d'un geste vers la gauche ou la droite (ou avec les flèches), avec zoom.
 * Toucher la photo affiche le texte de son écriteau dans un encart translucide en bas, qu'on fait défiler du doigt ;
 * la toucher de nouveau le masque. Sous la photo : écrire ou corriger l'écriteau (avec lecture automatique), supprimer la photo.
 * Sans `onEcriteau`, l'écriteau se lit mais ne se modifie pas.
 */
export function VisionneusePhoto({
  photos,
  idOuverte,
  onChanger,
  onFermer,
  onSupprimer,
  onEcriteau,
  onLireEcriteau,
}: {
  /** Les photos entre lesquelles on peut défiler, dans l'ordre. */
  photos: readonly PhotoVisite[];
  /** La photo ouverte ; null si la visionneuse est fermée (ou si cette photo n'existe plus). */
  idOuverte: string | null;
  onChanger: (photo: PhotoVisite) => void;
  onFermer: () => void;
  onSupprimer: (photo: PhotoVisite) => void;
  onEcriteau?: (photo: PhotoVisite, texte: string) => void;
  /** Lit le texte d'un écriteau sur une image ; sans cette fonction, l'écriteau se tape seulement. */
  onLireEcriteau?: (source: SourceLecture, photo: PhotoVisite) => Promise<ResultatLecture>;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const liste = useRef<FlatList<PhotoVisite>>(null);
    const [zoome, setZoome] = useState(false);
  const [afficher, setAfficher] = useState(false);
  const [edition, setEdition] = useState(false);
  const [brouillon, setBrouillon] = useState('');
  const [clavier, setClavier] = useState(0);
  const [lecture, setLecture] = useState(false);
  const index = idOuverte ? photos.findIndex((p) => p.id === idOuverte) : -1;
  const photo = index >= 0 ? photos[index] : null;
  const idPhoto = photo?.id ?? null;
  const ecriteau = photo?.ecriteau ?? '';

  // chaque photo s'ouvre avec l'écriteau masqué et sans saisie en cours
  useEffect(() => {
    setAfficher(false);
    setEdition(false);
    setBrouillon('');
    setLecture(false);
  }, [idPhoto]);

  useEffect(() => {
    const ouvre = Keyboard.addListener('keyboardDidShow', (e) => setClavier(e.endCoordinates.height));
    const ferme = Keyboard.addListener('keyboardDidHide', () => setClavier(0));
    return () => {
      ouvre.remove();
      ferme.remove();
    };
  }, []);

  const aller = (i: number) => {
    const cible = photos[i];
    if (!cible || i === index) return;
    liste.current?.scrollToIndex({ index: i, animated: true });
    onChanger(cible);
  };

  const confirmer = () => {
    if (!photo) return;
    Alert.alert('Supprimer cette photo ?', 'Elle sera retirée de la visite et effacée de ce téléphone.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          onSupprimer(photo);
          onFermer();
        },
      },
    ]);
  };
  const commencerEdition = () => {
    setBrouillon(ecriteau);
    setEdition(true);
  };
  /** Lit un écriteau sur une image ; le texte lu s'ajoute au champ, où on le relit et le corrige avant d'enregistrer. */
  const lire = async (source: SourceLecture) => {
    if (!photo || !onLireEcriteau || lecture) return;
    setLecture(true);
    try {
      const r = await onLireEcriteau(source, photo);
      if ('texte' in r) {
        setBrouillon((b) => ajouterAuTexte(b, r.texte));
        return;
      }
      const message = messageErreur(r.erreur);
      if (!message) return;
      if (r.erreur === 'refus') {
        Alert.alert(message.titre, message.texte, [
          { text: 'Annuler', style: 'cancel' },
          { text: 'Réglages', onPress: () => void Linking.openSettings() },
        ]);
      } else Alert.alert(message.titre, message.texte);
    } catch {
      const m = messageErreur('echec');
      if (m) Alert.alert(m.titre, m.texte);
    } finally {
      setLecture(false);
    }
  };
  const enregistrer = () => {
    if (photo && onEcriteau) onEcriteau(photo, brouillon);
    setEdition(false);
    setAfficher(brouillon.trim() !== '');
  };

  return (
    <Modal visible={photo !== null} transparent animationType="fade" onRequestClose={edition ? () => setEdition(false) : onFermer} statusBarTranslucent>
      <GestureHandlerRootView style={styles.fond}>
        {photo ? (
          <FlatList
            ref={liste}
            data={photos}
            keyExtractor={(p) => p.id}
            horizontal
            pagingEnabled
                        decelerationRate="fast"
            disableIntervalMomentum
            showsHorizontalScrollIndicator={false}
                        scrollEnabled={!edition && !zoome}
            initialScrollIndex={index}
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            initialNumToRender={1}
            windowSize={3}
            onMomentumScrollEnd={(e) => {
              const i = Math.round(e.nativeEvent.contentOffset.x / width);
              const cible = photos[i];
              if (cible && cible.id !== idPhoto) onChanger(cible);
            }}
            renderItem={({ item }) => (
              <View style={{ width, height }}>
                <Pressable style={styles.page} onPress={() => item.ecriteau && setAfficher((a) => !a)} accessibilityLabel={item.ecriteau ? "Afficher ou masquer l'écriteau" : 'Photo'}>
                                    <ZoomableImage uri={uriPhoto(item.fichier)} onZoom={setZoome} />
                </Pressable>
              </View>
            )}
          />
        ) : null}

        <Pressable style={[styles.fermer, { top: insets.top + 12 }]} onPress={onFermer} accessibilityRole="button" accessibilityLabel="Fermer">
          <Ionicons name="close" size={24} color="#FFFFFF" />
        </Pressable>
        {photos.length > 1 && photo ? (
          <View style={[styles.compteur, { top: insets.top + 12 }]}>
            <Text style={styles.compteurTexte}>
              {index + 1} / {photos.length}
            </Text>
          </View>
        ) : null}

        {afficher && ecriteau && !edition ? (
          <View style={[styles.ecriteau, { bottom: insets.bottom + 84, maxHeight: height * 0.26 }]}>
            <ScrollView nestedScrollEnabled showsVerticalScrollIndicator contentContainerStyle={styles.ecriteauContenu}>
              <Text style={styles.ecriteauTexte}>{ecriteau}</Text>
            </ScrollView>
          </View>
        ) : null}
        {!afficher && ecriteau && !edition ? (
          <View style={[styles.indiceConteneur, { bottom: insets.bottom + 72 }]} pointerEvents="none">
            <Text style={styles.indice}>Touche la photo pour lire l'écriteau</Text>
          </View>
        ) : null}

        {edition ? (
          <View style={[styles.edition, { bottom: clavier > 0 ? clavier + 8 : insets.bottom + 16 }]}>
            <Text style={styles.editionTitre}>Écriteau de l'œuvre</Text>
            {onLireEcriteau ? (
              <View style={styles.lectures}>
                <PastilleLecture icone="camera-outline" libelle="Photographier" desactive={lecture} onPress={() => void lire('appareil')} />
                <PastilleLecture icone="images-outline" libelle="Galerie" desactive={lecture} onPress={() => void lire('galerie')} />
                <PastilleLecture icone="scan-outline" libelle="Cette photo" desactive={lecture} onPress={() => void lire('cette-photo')} />
              </View>
            ) : null}
            {lecture ? <Text style={styles.lectureEnCours}>Lecture en cours…</Text> : null}
            <TextInput
              style={styles.editionChamp}
              value={brouillon}
              onChangeText={setBrouillon}
              placeholder="Recopie ici le texte du cartel (titre, artiste, date, commentaire…)"
              placeholderTextColor="rgba(255,255,255,0.5)"
              multiline
              autoFocus={!onLireEcriteau}
              maxLength={LONGUEUR_MAX_ECRITEAU}
              textAlignVertical="top"
            />
            <View style={styles.editionBoutons}>
              <Pressable style={styles.bouton} onPress={() => setEdition(false)} accessibilityRole="button">
                <Text style={styles.boutonTexte}>Annuler</Text>
              </Pressable>
              <Pressable style={[styles.bouton, styles.boutonPlein, lecture ? styles.inactif : null]} onPress={enregistrer} disabled={lecture} accessibilityRole="button">
                <Text style={styles.boutonTexte}>{brouillon.trim() ? 'Enregistrer' : ecriteau ? "Effacer l'écriteau" : 'Enregistrer'}</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={[styles.actions, { bottom: insets.bottom + 24 }]}>
            {onEcriteau ? (
              <Pressable style={styles.bouton} onPress={commencerEdition} accessibilityRole="button">
                <Ionicons name={ecriteau ? 'create-outline' : 'add-circle-outline'} size={18} color="#FFFFFF" />
                <Text style={styles.boutonTexte}>{ecriteau ? "Modifier l'écriteau" : "Ajouter l'écriteau"}</Text>
              </Pressable>
            ) : null}
            <Pressable style={styles.bouton} onPress={confirmer} accessibilityRole="button">
              <Ionicons name="trash-outline" size={18} color="#FFFFFF" />
              <Text style={styles.boutonTexte}>Supprimer</Text>
            </Pressable>
          </View>
        )}
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  rangeeFixe: { flexGrow: 0, marginTop: 10 },
  rangee: { gap: 8 },
  miniature: { width: 76, height: 76, borderRadius: 10, backgroundColor: colors.stone },
  mosaique: { flexDirection: 'row', flexWrap: 'wrap', gap: 3 },
  fond: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', alignItems: 'center', justifyContent: 'center' },
  fermer: { position: 'absolute', right: 16, width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', right: 5, bottom: 5, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  actions: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
  bouton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.15)' },
  boutonPlein: { backgroundColor: colors.accent },
  boutonTexte: { fontFamily: fonts.uiSemiBold, fontSize: 14, color: '#FFFFFF' },
  page: { flex: 1 },
  compteur: { position: 'absolute', left: 16, height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center' },
  compteurTexte: { fontFamily: fonts.uiSemiBold, fontSize: 13, color: '#FFFFFF' },
  fleche: { position: 'absolute', top: '50%', marginTop: -20, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  flecheGauche: { left: 8 },
  flecheDroite: { right: 8 },
  ecriteau: { position: 'absolute', left: 12, right: 12, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.58)' },
  ecriteauContenu: { paddingHorizontal: 16, paddingVertical: 12 },
  ecriteauTexte: { fontFamily: fonts.ui, fontSize: 15, lineHeight: 22, color: '#FFFFFF' },
  indiceConteneur: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  indice: { fontFamily: fonts.ui, fontSize: 12, color: 'rgba(255,255,255,0.7)' },
  edition: { position: 'absolute', left: 16, right: 16, padding: 14, borderRadius: 18, backgroundColor: 'rgba(20,20,20,0.96)' },
  editionTitre: { fontFamily: fonts.uiSemiBold, fontSize: 14, color: '#FFFFFF' },
  lectures: { marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pastille: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.15)' },
  pastilleTexte: { fontFamily: fonts.uiSemiBold, fontSize: 13, color: '#FFFFFF' },
  inactif: { opacity: 0.45 },
  lectureEnCours: { marginTop: 8, fontFamily: fonts.ui, fontSize: 13, color: 'rgba(255,255,255,0.7)' },
  editionChamp: { marginTop: 10, minHeight: 110, maxHeight: 220, borderRadius: 12, padding: 12, backgroundColor: 'rgba(255,255,255,0.1)', fontFamily: fonts.ui, fontSize: 15, lineHeight: 22, color: '#FFFFFF' },
  editionBoutons: { marginTop: 12, flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
});
