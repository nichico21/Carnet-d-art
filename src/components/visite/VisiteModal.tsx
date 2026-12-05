import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, Keyboard, Linking, Modal, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ARTWORKS } from '../../data/artworks.generated';
import { Artwork } from '../../types/artwork';
import { useCarnet } from '../../store/CarnetContext';
import { useContribution, useContributions } from '../../store/contributions';
import { LONGUEUR_MAX_COMMENTAIRE, formaterDate } from '../../store/contributionsCore';
import { storeVisites, useVisite } from '../../store/visites';
import { CiblePhoto, EntreeOeuvre, LONGUEUR_MAX_AVIS, LONGUEUR_MAX_NOTE, OeuvreLibre, PhotoVisite, Visite, entreeDe, estLibre, progression, resumeTexte, toutesLesPhotos } from '../../visites/visites';
import { ResultatCapture, importerPhotos, prendrePhoto } from '../../visites/capture';
import { lireEcriteauDepuis } from '../../visites/ocr';
import { uriPhoto } from '../../visites/photos';
import { ProgresImport, libelleProgres, pourcentage } from '../../visites/progres';
import { ArtworkCover } from '../ArtworkCover';
import { ArtworkDetail } from '../ArtworkDetail';
import { ExpositionImage } from '../ExpositionImage';
import { StarRating } from '../StarRating';
import { AjouterOeuvre } from './AjouterOeuvre';
import { MiniaturesPhotos, MosaiquePhotos, VisionneusePhoto } from './PhotosVisite';
import { useTexteEnregistre } from './useTexteEnregistre';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';

const MARGE = 20;
const HAUTEUR_HERO = 220;
/** La liste des œuvres de l'exposition (à cocher, à photographier) et le bouton « Œuvre » : masqués pour l'instant, le code est conservé. */
const AFFICHER_LISTE_OEUVRES = false;

interface Props {
  idVisite: string | null;
  onClose: () => void;
  /** Ferme aussi l'écran qui a ouvert la visite (la fiche de l'exposition), quand on part vers un autre onglet. */
  onFermerTout?: () => void;
}

/**
 * L'écran d'une visite d'exposition : la progression, la liste des œuvres (à cocher, à photographier, à commenter), les œuvres
 * ajoutées hors catalogue, les photos libres et une note. Terminée, la visite affiche son récapitulatif.
 */
export function VisiteModal({ idVisite, onClose, onFermerTout }: Props) {
  const visite = useVisite(idVisite);
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { notes, favoris, setNote, toggleFavori } = useCarnet();
  // Dans une fenêtre Android, la valeur de la bibliothèque peut être trop petite : on prend le plus grand des deux nombres
  const haut = Math.max(insets.top, StatusBar.currentHeight ?? 0);
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [ajout, setAjout] = useState(false);
  const [oeuvreOuverte, setOeuvreOuverte] = useState<Artwork | null>(null);
  const [photoVue, setPhotoVue] = useState<PhotoVisite | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [progres, setProgres] = useState<ProgresImport | null>(null);
  const [clavier, setClavier] = useState(0);
  const defileur = useRef<ScrollView>(null);
  const yListe = useRef(0);
  const yLignes = useRef<Record<string, number>>({});
  const yNote = useRef(0);
  const yAvis = useRef(0);
  const scrollY = useRef(new Animated.Value(0)).current;
  const [compact, setCompact] = useState(false);
  const parId = useMemo(() => new Map(ARTWORKS.map((a) => [a.id, a] as const)), []);
  // le bandeau fixe : un tiers de l'en-tête, il apparaît quand l'en-tête a quasiment quitté l'écran
  const hauteurHero = HAUTEUR_HERO + haut;
  const hauteurBandeau = Math.round(hauteurHero / 3);
  const debutBandeau = hauteurHero - hauteurBandeau - 30;
  const opaciteBandeau = useMemo(() => scrollY.interpolate({ inputRange: [debutBandeau, debutBandeau + 30], outputRange: [0, 1], extrapolate: 'clamp' }), [scrollY, debutBandeau]);
  const aller = navigation.navigate as (nom: string, params?: object) => void;

  useEffect(() => {
    setOuverte(null);
    setAjout(false);
    setOeuvreOuverte(null);
    setPhotoVue(null);
    defileur.current?.scrollTo({ y: 0, animated: false });
  }, [idVisite]);

  useEffect(() => {
    const ouvre = Keyboard.addListener('keyboardDidShow', (e) => setClavier(e.endCoordinates.height));
    const ferme = Keyboard.addListener('keyboardDidHide', () => setClavier(0));
    return () => {
      ouvre.remove();
      ferme.remove();
    };
  }, []);

  const remonter = (y: number) => {
    setTimeout(() => defileur.current?.scrollTo({ y: Math.max(0, y - 12), animated: true }), 300);
  };

  const alerterRefus = () =>
    Alert.alert('Accès à l\'appareil photo refusé', "Autorise l'appareil photo pour Carnet d'Art dans les réglages du téléphone, puis réessaie.", [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Réglages', onPress: () => void Linking.openSettings() },
    ]);

  /** Prend ou importe des photos, puis les ajoute à la visite (les copies se font l'une après l'autre). */
  const ajouterDepuis = async (source: () => Promise<ResultatCapture>, cible: CiblePhoto) => {
    if (!visite || occupe) return;
    setOccupe(true);
    try {
      const resultat = await source();
      if (resultat.refus) {
        alerterRefus();
        return;
      }
      const total = resultat.photos.length;
      let fait = 0;
      if (total > 0) setProgres({ fait, total });
      for (const p of resultat.photos) {
        await storeVisites.ajouterPhoto(visite.id, cible, p.uri, { largeur: p.largeur, hauteur: p.hauteur });
        fait += 1;
        setProgres({ fait, total });
      }
    } catch {
      Alert.alert('Photo non enregistrée', "La photo n'a pas pu être enregistrée sur ce téléphone. Vérifie qu'il reste de la place, puis réessaie.");
    } finally {
      setOccupe(false);
      setProgres(null);
    }
  };

  const confirmerSuppression = () => {
    if (!visite) return;
    Alert.alert('Supprimer cette visite ?', "Ses photos seront effacées de ce téléphone, et les « Vu en vrai » qu'elle a créés seront retirés des œuvres.", [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          void storeVisites.supprimerVisite(visite.id);
          onClose();
        },
      },
    ]);
  };

  const oeuvres = visite ? visite.oeuvresIds.map((id) => parId.get(id)).filter((a): a is Artwork => a !== undefined) : [];
  const exclues = useMemo(() => new Set(visite?.oeuvresIds ?? []), [visite?.oeuvresIds]);
  const prog = visite ? progression(visite) : null;
  // la visionneuse relit les photos dans la visite : un écriteau enregistré s'affiche aussitôt, et une photo supprimée disparaît
  const photosVisite = visite ? toutesLesPhotos(visite) : [];

  return (
    <Modal visible={visite !== null} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      {visite && prog && (
        <View style={styles.container}>
          <ScrollView
            ref={defileur}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 40 + clavier }}
            scrollEventThrottle={16}
            onScroll={(e) => {
              const y = e.nativeEvent.contentOffset.y;
              scrollY.setValue(y);
              setCompact(y > debutBandeau);
            }}
          >
            <View style={[styles.hero, { height: hauteurHero }]}>
              {visite.imageUrl ? (
                <ExpositionImage imageUrl={visite.imageUrl} />
              ) : (
                <View style={styles.heroNeutre}>
                  <Ionicons name={estLibre(visite) ? 'business-outline' : 'image-outline'} size={44} color={colors.textSecondary} />
                </View>
              )}
              <Pressable onPress={onClose} hitSlop={10} style={[styles.fermer, { top: haut + 8 }]} accessibilityRole="button" accessibilityLabel="Fermer la visite">
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </Pressable>
            </View>
            <View style={styles.entete}>
              <Text style={[styles.etat, visite.terminee ? styles.etatTerminee : null]}>{visite.terminee ? 'VISITE TERMINÉE' : 'VISITE EN COURS'}</Text>
              <Text style={styles.titre}>{visite.titre}</Text>
              <Text style={styles.sousTitre}>
                {formaterDate(visite.date)}
                {visite.lieu ? ` · ${visite.lieu}` : ''}
              </Text>

              {AFFICHER_LISTE_OEUVRES ? (
                <View>
                <Text style={styles.progressionTexte}>
                  {prog.total > 0
                    ? `${prog.vues} / ${prog.total} œuvres vues`
                    : estLibre(visite)
                      ? 'Ajoute les œuvres que tu vois, avec leurs photos.'
                      : "Aucune œuvre de l'exposition dans le catalogue : ajoute celles que tu vois."}
                  {prog.libres > 0 ? ` · ${prog.libres} autre${prog.libres > 1 ? 's' : ''}` : ''}
                </Text>
                {prog.total > 0 ? (
                  <View style={styles.barre}>
                    <View style={[styles.barreRemplie, { width: `${Math.round((prog.vues / prog.total) * 100)}%` }]} />
                  </View>
                ) : null}
                </View>
              ) : null}

              <View style={styles.actions}>
                <BoutonAction icone="camera-outline" libelle="Photo" desactive={occupe} onPress={() => void ajouterDepuis(prendrePhoto, { type: 'visite' })} />
                <BoutonAction icone="images-outline" libelle="Importer" desactive={occupe} onPress={() => void ajouterDepuis(importerPhotos, { type: 'visite' })} />
                {AFFICHER_LISTE_OEUVRES ? <BoutonAction icone="add-circle-outline" libelle="Œuvre" desactive={false} onPress={() => setAjout(true)} /> : null}
              </View>
            </View>

            {visite.terminee ? <Recapitulatif visite={visite} parId={parId} onPhoto={setPhotoVue} /> : null}

            {AFFICHER_LISTE_OEUVRES && oeuvres.length > 0 ? (
              <View onLayout={(e) => (yListe.current = e.nativeEvent.layout.y)}>
                <Text style={styles.sectionTitre}>Œuvres de l'exposition</Text>
                {oeuvres.map((a) => (
                  <LigneOeuvre
                    key={a.id}
                    oeuvre={a}
                    entree={entreeDe(visite, a.id)}
                    ouverte={ouverte === a.id}
                    occupe={occupe}
                    onBasculer={() => setOuverte((o) => (o === a.id ? null : a.id))}
                    onVu={(vu) => void storeVisites.basculerVu(visite.id, a.id, vu)}
                    onPhoto={() => void ajouterDepuis(prendrePhoto, { type: 'oeuvre', id: a.id })}
                    onImporter={() => void ajouterDepuis(importerPhotos, { type: 'oeuvre', id: a.id })}
                    onVoirPhoto={setPhotoVue}
                    onFiche={() => setOeuvreOuverte(a)}
                    onPosition={(y) => (yLignes.current[a.id] = y)}
                    onFocusCommentaire={() => remonter(yListe.current + (yLignes.current[a.id] ?? 0))}
                  />
                ))}
              </View>
            ) : null}

            {visite.libres.length > 0 ? (
              <View>
                <Text style={styles.sectionTitre}>Autres œuvres vues</Text>
                {visite.libres.map((l) => (
                  <LigneLibre
                    key={l.id}
                    libre={l}
                    ouverte={ouverte === l.id}
                    occupe={occupe}
                    onBasculer={() => setOuverte((o) => (o === l.id ? null : l.id))}
                    onPhoto={() => void ajouterDepuis(prendrePhoto, { type: 'libre', id: l.id })}
                    onImporter={() => void ajouterDepuis(importerPhotos, { type: 'libre', id: l.id })}
                    onVoirPhoto={setPhotoVue}
                    onRetirer={() =>
                      Alert.alert('Retirer cette œuvre ?', 'Ses photos seront effacées de ce téléphone.', [
                        { text: 'Annuler', style: 'cancel' },
                        { text: 'Retirer', style: 'destructive', onPress: () => void storeVisites.retirerLibre(visite.id, l.id) },
                      ])
                    }
                  />
                ))}
              </View>
            ) : null}

            {!visite.terminee && photosVisite.length > 0 ? (
              <View style={styles.bloc}>
                <Text style={styles.sectionTitre}>Photos</Text>
                <MosaiquePhotos photos={photosVisite} marge={MARGE} onOuvrir={setPhotoVue} />
              </View>
            ) : null}

            <View style={styles.bloc} onLayout={(e) => (yNote.current = e.nativeEvent.layout.y)}>
              <Text style={styles.sectionTitre}>Mes notes</Text>
              <NoteVisite key={visite.id} visite={visite} onFocus={() => remonter(yNote.current)} />
            </View>

            <View style={styles.bloc} onLayout={(e) => (yAvis.current = e.nativeEvent.layout.y)}>
              <Text style={styles.sectionTitre}>Mon avis sur la visite</Text>
              <AvisVisite key={visite.id} visite={visite} onFocus={() => remonter(yAvis.current)} />
            </View>

            <View style={styles.pied}>
              <Pressable
                style={[styles.boutonPrincipal, visite.terminee ? styles.boutonSecondaire : null]}
                onPress={() => {
                  if (visite.terminee) void storeVisites.rouvrir(visite.id);
                  else {
                    void storeVisites.terminer(visite.id);
                    defileur.current?.scrollTo({ y: 0, animated: true });
                  }
                }}
                accessibilityRole="button"
              >
                <Text style={[styles.boutonPrincipalTexte, visite.terminee ? styles.boutonSecondaireTexte : null]}>{visite.terminee ? 'Rouvrir la visite' : 'Terminer la visite'}</Text>
              </Pressable>
              <Pressable onPress={confirmerSuppression} style={styles.supprimer} accessibilityRole="button">
                <Text style={styles.supprimerTexte}>Supprimer cette visite</Text>
              </Pressable>
            </View>
          </ScrollView>

          {compact ? (
            <Animated.View style={[styles.bandeau, { height: hauteurBandeau, opacity: opaciteBandeau }]}>
              {visite.imageUrl ? <ExpositionImage imageUrl={visite.imageUrl} /> : null}
              <View style={styles.bandeauVoile} pointerEvents="none" />
              <View style={[styles.bandeauContenu, { paddingTop: haut }]}>
                <Text style={styles.bandeauTitre} numberOfLines={1}>
                  {visite.titre}
                </Text>
                <Pressable onPress={onClose} hitSlop={10} style={styles.bandeauFermer} accessibilityRole="button" accessibilityLabel="Fermer la visite">
                  <Ionicons name="close" size={20} color="#FFFFFF" />
                </Pressable>
              </View>
            </Animated.View>
          ) : null}

          {occupe ? (
            <View style={[styles.progres, { bottom: insets.bottom + 16 }]} pointerEvents="none">
              <Text style={styles.progresTexte}>{libelleProgres(progres)}</Text>
              <View style={styles.progresPiste}>
                <View style={[styles.progresBarre, { width: `${pourcentage(progres)}%` }]} />
              </View>
            </View>
          ) : null}

          <AjouterOeuvre
            visible={ajout}
            exclues={exclues}
            onFermer={() => setAjout(false)}
            onChoisir={(a) => void storeVisites.ajouterOeuvre(visite.id, a.id)}
            onLibre={(titre, artiste) => void storeVisites.ajouterLibre(visite.id, { titre, artiste })}
          />

          <VisionneusePhoto photos={photosVisite} idOuverte={photoVue?.id ?? null} onChanger={setPhotoVue} onFermer={() => setPhotoVue(null)} onSupprimer={(p) => void storeVisites.supprimerPhoto(visite.id, p.id)} onEcriteau={(p, texte) => void storeVisites.definirEcriteau(visite.id, p.id, texte)} onLireEcriteau={(source, p) => lireEcriteauDepuis(source, uriPhoto(p.fichier))} />

          <ArtworkDetail
            artwork={oeuvreOuverte}
            onClose={() => setOeuvreOuverte(null)}
            note={oeuvreOuverte ? notes[oeuvreOuverte.id] ?? 0 : 0}
            onChangeNote={(n) => oeuvreOuverte && setNote(oeuvreOuverte.id, n)}
            favori={oeuvreOuverte ? favoris[oeuvreOuverte.id] ?? false : false}
            onToggleFavori={() => oeuvreOuverte && toggleFavori(oeuvreOuverte.id)}
            onNavigateTab={(tab) => {
              setOeuvreOuverte(null);
              onClose();
              onFermerTout?.();
              aller(tab);
            }}
            onOuvrirBoutique={(artworkId) => {
              setOeuvreOuverte(null);
              onClose();
              onFermerTout?.();
              aller('Boutique', { artworkId });
            }}
          />
        </View>
      )}
    </Modal>
  );
}

// ───────────────────────────── Morceaux de l'écran ─────────────────────────────

function BoutonAction({ icone, libelle, desactive, onPress }: { icone: 'camera-outline' | 'images-outline' | 'add-circle-outline'; libelle: string; desactive: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.action, desactive ? styles.actionInactive : null]} onPress={onPress} disabled={desactive} accessibilityRole="button" accessibilityLabel={libelle}>
      <Ionicons name={icone} size={20} color={colors.accent} />
      <Text style={styles.actionTexte}>{libelle}</Text>
    </Pressable>
  );
}

function BoutonsPhoto({ occupe, onPhoto, onImporter }: { occupe: boolean; onPhoto: () => void; onImporter: () => void }) {
  return (
    <View style={styles.boutonsPhoto}>
      <Pressable style={[styles.petitBouton, occupe ? styles.actionInactive : null]} onPress={onPhoto} disabled={occupe} accessibilityRole="button">
        <Ionicons name="camera-outline" size={18} color={colors.accent} />
        <Text style={styles.petitBoutonTexte}>Prendre une photo</Text>
      </Pressable>
      <Pressable style={[styles.petitBouton, occupe ? styles.actionInactive : null]} onPress={onImporter} disabled={occupe} accessibilityRole="button">
        <Ionicons name="images-outline" size={18} color={colors.accent} />
        <Text style={styles.petitBoutonTexte}>Importer</Text>
      </Pressable>
    </View>
  );
}

interface LigneOeuvreProps {
  oeuvre: Artwork;
  entree: EntreeOeuvre;
  ouverte: boolean;
  occupe: boolean;
  onBasculer: () => void;
  onVu: (vu: boolean) => void;
  onPhoto: () => void;
  onImporter: () => void;
  onVoirPhoto: (photo: PhotoVisite) => void;
  onFiche: () => void;
  onPosition: (y: number) => void;
  onFocusCommentaire: () => void;
}

function LigneOeuvre({ oeuvre, entree, ouverte, occupe, onBasculer, onVu, onPhoto, onImporter, onVoirPhoto, onFiche, onPosition, onFocusCommentaire }: LigneOeuvreProps) {
  return (
    <View style={styles.ligne} onLayout={(e) => onPosition(e.nativeEvent.layout.y)}>
      <Pressable style={styles.ligneHaut} onPress={onBasculer} accessibilityRole="button" accessibilityState={{ expanded: ouverte }}>
        <View style={styles.miniatureOeuvre}>
          <ArtworkCover artwork={oeuvre} />
        </View>
        <View style={styles.ligneTextes}>
          <Text style={styles.ligneTitre} numberOfLines={2}>
            {oeuvre.titre}
          </Text>
          <Text style={styles.ligneArtiste} numberOfLines={1}>
            {oeuvre.artiste}
            {entree.photos.length > 0 ? ` · ${entree.photos.length} photo${entree.photos.length > 1 ? 's' : ''}` : ''}
          </Text>
        </View>
        <Pressable onPress={() => onVu(!entree.vu)} hitSlop={10} style={[styles.coche, entree.vu ? styles.cocheActive : null]} accessibilityRole="checkbox" accessibilityState={{ checked: entree.vu }} accessibilityLabel="Vu">
          {entree.vu ? <Ionicons name="checkmark" size={18} color="#FFFFFF" /> : null}
        </Pressable>
      </Pressable>

      {ouverte ? (
        <View style={styles.detail}>
          <BoutonsPhoto occupe={occupe} onPhoto={onPhoto} onImporter={onImporter} />
          <MiniaturesPhotos photos={entree.photos} onOuvrir={onVoirPhoto} />
          <CommentaireOeuvre idOeuvre={oeuvre.id} onFocus={onFocusCommentaire} />
          <Pressable onPress={onFiche} style={styles.lienFiche} accessibilityRole="link">
            <Text style={styles.lienFicheTexte}>Ouvrir la fiche de l'œuvre</Text>
            <Ionicons name="arrow-forward" size={16} color={colors.accent} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

interface LigneLibreProps {
  libre: OeuvreLibre;
  ouverte: boolean;
  occupe: boolean;
  onBasculer: () => void;
  onPhoto: () => void;
  onImporter: () => void;
  onVoirPhoto: (photo: PhotoVisite) => void;
  onRetirer: () => void;
}

function LigneLibre({ libre, ouverte, occupe, onBasculer, onPhoto, onImporter, onVoirPhoto, onRetirer }: LigneLibreProps) {
  return (
    <View style={styles.ligne}>
      <Pressable style={styles.ligneHaut} onPress={onBasculer} accessibilityRole="button" accessibilityState={{ expanded: ouverte }}>
        <View style={[styles.miniatureOeuvre, styles.miniatureLibre]}>
          <Ionicons name="image-outline" size={22} color={colors.textSecondary} />
        </View>
        <View style={styles.ligneTextes}>
          <Text style={styles.ligneTitre} numberOfLines={2}>
            {libre.titre}
          </Text>
          <Text style={styles.ligneArtiste} numberOfLines={1}>
            {libre.artiste || 'Artiste non précisé'}
            {libre.photos.length > 0 ? ` · ${libre.photos.length} photo${libre.photos.length > 1 ? 's' : ''}` : ''}
          </Text>
        </View>
        <Ionicons name={ouverte ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textSecondary} />
      </Pressable>
      {ouverte ? (
        <View style={styles.detail}>
          <BoutonsPhoto occupe={occupe} onPhoto={onPhoto} onImporter={onImporter} />
          <MiniaturesPhotos photos={libre.photos} onOuvrir={onVoirPhoto} />
          <Pressable onPress={onRetirer} style={styles.lienFiche} accessibilityRole="button">
            <Text style={styles.retirerTexte}>Retirer cette œuvre de la visite</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

/** Le commentaire d'une œuvre : le même que celui de sa fiche, un seul par œuvre. */
function CommentaireOeuvre({ idOeuvre, onFocus }: { idOeuvre: string; onFocus: () => void }) {
  const { contribution, pret, definirCommentaire } = useContribution(idOeuvre);
  const { texte, changer, envoyer } = useTexteEnregistre(contribution.commentaire, pret, (t) => void definirCommentaire(t));
  return (
    <TextInput
      style={styles.champ}
      value={texte}
      onChangeText={changer}
      onFocus={onFocus}
      onBlur={envoyer}
      placeholder="Un commentaire sur cette œuvre…"
      placeholderTextColor={colors.textSecondary}
      multiline
      maxLength={LONGUEUR_MAX_COMMENTAIRE}
      textAlignVertical="top"
    />
  );
}

function NoteVisite({ visite, onFocus }: { visite: Visite; onFocus: () => void }) {
  const { texte, changer, envoyer, enregistre } = useTexteEnregistre(visite.note, true, (t) => void storeVisites.definirNote(visite.id, t));
  return (
    <View>
      <TextInput
        style={styles.champ}
        value={texte}
        onChangeText={changer}
        onFocus={onFocus}
        onBlur={envoyer}
        placeholder="Ton impression d'ensemble, ce qui t'a marqué…"
        placeholderTextColor={colors.textSecondary}
        multiline
        maxLength={LONGUEUR_MAX_NOTE}
        textAlignVertical="top"
      />
      <Text style={styles.aide}>{enregistre ? 'Enregistré sur ce téléphone' : 'Visible par toi seul, enregistré sur ce téléphone'}</Text>
    </View>
  );
}

/** L'avis sur la visite : une note sur cinq étoiles et un commentaire destiné à être partagé. */
function AvisVisite({ visite, onFocus }: { visite: Visite; onFocus: () => void }) {
  const { texte, changer, envoyer, enregistre } = useTexteEnregistre(visite.avis.commentaire, true, (t) => void storeVisites.definirAvisCommentaire(visite.id, t));
  return (
    <View>
      <View style={styles.etoiles}>
        <StarRating value={visite.avis.note} onChange={(n) => void storeVisites.definirAvisNote(visite.id, n)} />
      </View>
      <TextInput
        style={styles.champ}
        value={texte}
        onChangeText={changer}
        onFocus={onFocus}
        onBlur={envoyer}
        placeholder="Ton avis, pour celles et ceux qui hésitent à y aller…"
        placeholderTextColor={colors.textSecondary}
        multiline
        maxLength={LONGUEUR_MAX_AVIS}
        textAlignVertical="top"
      />
      <Text style={styles.aide}>{enregistre ? 'Enregistré sur ce téléphone, pas encore partagé' : 'Pensé pour être partagé avec les autres ; pour l\'instant, il reste sur ce téléphone'}</Text>
    </View>
  );
}

/** Le récapitulatif d'une visite terminée : le résumé, toutes les photos, et les commentaires des œuvres vues. */
function Recapitulatif({ visite, parId, onPhoto }: { visite: Visite; parId: ReadonlyMap<string, Artwork>; onPhoto: (photo: PhotoVisite) => void }) {
  const contributions = useContributions();
  const photos = toutesLesPhotos(visite);
  const commentaires = visite.oeuvresIds
    .filter((id) => entreeDe(visite, id).vu && contributions[id]?.commentaire)
    .map((id) => ({ id, titre: parId.get(id)?.titre ?? '', texte: contributions[id].commentaire }));
  return (
    <View style={styles.recap}>
      <Text style={styles.recapTitre}>Récapitulatif</Text>
      <Text style={styles.recapResume}>{resumeTexte(visite)}</Text>
      {photos.length > 0 ? (
        <View style={styles.recapMosaique}>
          <MosaiquePhotos photos={photos} marge={MARGE} onOuvrir={onPhoto} />
        </View>
      ) : null}
      {commentaires.map((c) => (
        <View key={c.id} style={styles.recapCommentaire}>
          <Text style={styles.recapCommentaireTitre}>{c.titre}</Text>
          <Text style={styles.recapCommentaireTexte}>{c.texte}</Text>
        </View>
      ))}
      {visite.note ? (
        <View style={styles.recapCommentaire}>
          <Text style={styles.recapCommentaireTitre}>Ma note</Text>
          <Text style={styles.recapCommentaireTexte}>{visite.note}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  bandeau: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: '#171513', overflow: 'hidden' },
  bandeauVoile: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)' },
  bandeauContenu: { ...StyleSheet.absoluteFillObject, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: MARGE },
  bandeauTitre: { flex: 1, fontFamily: fonts.display, fontSize: 20, color: '#FFFFFF' },
  bandeauFermer: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.2)' },
  etoiles: { marginTop: 4, alignItems: 'flex-start' },
  hero: { backgroundColor: colors.stone },
  heroNeutre: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  entete: { paddingHorizontal: MARGE, paddingTop: 16, paddingBottom: 18, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  fermer: { position: 'absolute', right: MARGE, width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)' },
  etat: { marginTop: 4, fontFamily: fonts.uiSemiBold, fontSize: 12, letterSpacing: 1.2, color: colors.accent },
  etatTerminee: { color: colors.textSecondary },
  titre: { marginTop: 6, fontFamily: fonts.display, fontSize: 30, lineHeight: 33, color: colors.textPrimary },
  sousTitre: { marginTop: 4, fontFamily: fonts.ui, fontSize: 14, color: colors.textSecondary },
  progressionTexte: { marginTop: 16, fontFamily: fonts.uiMedium, fontSize: 14, lineHeight: 20, color: colors.textPrimary },
  barre: { marginTop: 8, height: 6, borderRadius: 3, backgroundColor: colors.stone, overflow: 'hidden' },
  barreRemplie: { height: 6, borderRadius: 3, backgroundColor: colors.accent },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  action: { flex: 1, height: 46, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  actionInactive: { opacity: 0.45 },
  actionTexte: { fontFamily: fonts.uiSemiBold, fontSize: 14, color: colors.textPrimary },
  progres: { position: 'absolute', left: MARGE, right: MARGE, padding: 14, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  progresTexte: { fontFamily: fonts.uiSemiBold, fontSize: 14, color: colors.textPrimary },
  progresPiste: { marginTop: 10, height: 6, borderRadius: 3, backgroundColor: colors.stone, overflow: 'hidden' },
  progresBarre: { height: 6, borderRadius: 3, backgroundColor: colors.accent },
  sectionTitre: { marginTop: 26, marginBottom: 8, paddingHorizontal: MARGE, fontFamily: fonts.display, fontSize: 22, color: colors.textPrimary },
  bloc: { paddingHorizontal: MARGE },
  ligne: { borderBottomWidth: 1, borderBottomColor: colors.border, marginHorizontal: MARGE },
  ligneHaut: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  miniatureOeuvre: { width: 56, height: 56, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.stone },
  miniatureLibre: { alignItems: 'center', justifyContent: 'center' },
  ligneTextes: { flex: 1 },
  ligneTitre: { fontFamily: fonts.uiSemiBold, fontSize: 15, lineHeight: 20, color: colors.textPrimary },
  ligneArtiste: { marginTop: 1, fontFamily: fonts.ui, fontSize: 13, color: colors.textSecondary },
  coche: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: colors.textSecondary, alignItems: 'center', justifyContent: 'center' },
  cocheActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  detail: { paddingBottom: 16 },
  boutonsPhoto: { flexDirection: 'row', gap: 10 },
  petitBouton: { flex: 1, height: 42, borderRadius: 12, backgroundColor: colors.stone, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  petitBoutonTexte: { fontFamily: fonts.uiSemiBold, fontSize: 13, color: colors.textPrimary },
  champ: { marginTop: 12, minHeight: 90, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 14, backgroundColor: colors.surface, fontFamily: fonts.ui, fontSize: 15, lineHeight: 22, color: colors.textPrimary },
  aide: { marginTop: 6, fontFamily: fonts.ui, fontSize: 12, color: colors.textSecondary },
  lienFiche: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14 },
  lienFicheTexte: { fontFamily: fonts.uiSemiBold, fontSize: 14, color: colors.accent },
  retirerTexte: { fontFamily: fonts.uiSemiBold, fontSize: 14, color: colors.negative },
  recap: { paddingHorizontal: MARGE, paddingVertical: 20, backgroundColor: colors.accentSoft },
  recapTitre: { fontFamily: fonts.display, fontSize: 24, color: colors.textPrimary },
  recapResume: { marginTop: 4, fontFamily: fonts.uiMedium, fontSize: 14, color: colors.textSecondary },
  recapMosaique: { marginTop: 14 },
  recapCommentaire: { marginTop: 16 },
  recapCommentaireTitre: { fontFamily: fonts.uiSemiBold, fontSize: 14, color: colors.textPrimary },
  recapCommentaireTexte: { marginTop: 3, fontFamily: fonts.ui, fontSize: 14, lineHeight: 21, color: colors.textPrimary },
  pied: { marginTop: 30, paddingHorizontal: MARGE },
  boutonPrincipal: { height: 50, borderRadius: 14, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  boutonSecondaire: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  boutonPrincipalTexte: { fontFamily: fonts.uiSemiBold, fontSize: 16, color: '#FFFFFF' },
  boutonSecondaireTexte: { color: colors.textPrimary },
  supprimer: { alignItems: 'center', paddingVertical: 18 },
  supprimerTexte: { fontFamily: fonts.uiMedium, fontSize: 14, color: colors.negative },
});
