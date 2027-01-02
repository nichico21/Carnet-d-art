import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Linking, Modal, Platform, Pressable, StatusBar, StyleSheet, Text, TurboModuleRegistry, View } from 'react-native';
import type { WebView as TypeWebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ARTWORKS } from '../../data/artworks.generated';
import { SITE, carnetPourMusee, lienMusee } from '../../musee/lien';
import { SCRIPT_RETOUR, lireMessage, scriptCarnet, scriptMarges, scriptVeille } from '../../musee/pont';
import { useCarnet } from '../../store/CarnetContext';
import { Artwork } from '../../types/artwork';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { ArtworkDetail } from '../ArtworkDetail';

// Une application installée avant l'ajout de react-native-webview n'en contient pas la partie native : charger le module la ferait
// planter. On ne le charge donc que s'il est là ; sinon, le musée s'ouvre dans le navigateur, comme avant.
declare const require: (chemin: string) => unknown;
const disponible = Platform.OS !== 'web' && TurboModuleRegistry.get('RNCWebViewModule') != null;
const composantWebView = () => (require('react-native-webview') as typeof import('react-native-webview')).WebView;

/** Ce qu'on demande à voir : une de nos salles, ou son propre musée (sans salle). */
export interface EntreeMusee {
  salle?: string;
}

interface Props {
  entree: EntreeMusee | null;
  onFermer: () => void;
}

/** Le musée virtuel en plein écran : la visite en trois dimensions, et la fiche complète d'une œuvre par-dessus. */
export function MuseeVirtuel({ entree, onFermer }: Props) {
  const { favoris, datesAjout } = useCarnet();
  const carnet = useMemo(() => carnetPourMusee(Object.keys(favoris).filter((id) => favoris[id]), datesAjout), [favoris, datesAjout]);

  useEffect(() => {
    if (!entree || disponible) return;
    void Linking.openURL(lienMusee(carnet, entree.salle)).catch(() => {});
    onFermer();
  }, [entree, carnet, onFermer]);

  if (!entree || !disponible) return null;
  return <Visite entree={entree} carnet={carnet} onFermer={onFermer} />;
}

function Visite({ entree, carnet, onFermer }: { entree: EntreeMusee; carnet: string; onFermer: () => void }) {
  const WebView = composantWebView();
  const navigation = useNavigation();
  const aller = navigation.navigate as (nom: string, params?: object) => void;
  const insets = useSafeAreaInsets();
  const haut = Math.max(insets.top, StatusBar.currentHeight ?? 0);
  const { notes, favoris, setNote, toggleFavori } = useCarnet();
  const page = useRef<TypeWebView>(null);
  // L'adresse ne change plus une fois la visite commencée : la changer rechargerait la salle
  const [source] = useState(() => ({ uri: lienMusee(carnet, entree.salle) }));
  const [pret, setPret] = useState(false);
  const [echec, setEchec] = useState(false);
  const [essai, setEssai] = useState(0);
  const [oeuvre, setOeuvre] = useState<Artwork | null>(null);
  const marges = scriptMarges(haut, insets.bottom);

  // Une œuvre ajoutée au carnet pendant la visite apparaît aussitôt dans « Mon carnet », côté musée
  useEffect(() => {
    if (pret) page.current?.injectJavaScript(scriptCarnet(carnet));
  }, [carnet, pret]);

  // La musique s'arrête quand l'application passe à l'arrière-plan
  useEffect(() => {
    const suivi = AppState.addEventListener('change', (etat) => page.current?.injectJavaScript(scriptVeille(etat !== 'active')));
    return () => suivi.remove();
  }, []);

  const surMessage = (texte: string) => {
    const m = lireMessage(texte);
    if (!m) return;
    if (m.type === 'pret') setPret(true);
    else if (m.type === 'fermer') onFermer();
    else {
      const trouvee = ARTWORKS.find((a) => a.id === m.id);
      if (trouvee) setOeuvre(trouvee);
      else Alert.alert('Fiche indisponible', "Cette œuvre n'est pas encore dans le catalogue de l'application.");
    }
  };

  const recommencer = () => {
    setPret(false);
    setEchec(false);
    setEssai((n) => n + 1);
  };
  // Le système peut arrêter la page s'il manque de mémoire : on propose de reprendre, plutôt que de laisser un écran vide
  const interrompre = () => {
    setPret(false);
    setEchec(true);
  };

  return (
    <Modal visible animationType="fade" onRequestClose={() => (pret ? page.current?.injectJavaScript(SCRIPT_RETOUR) : onFermer())} statusBarTranslucent navigationBarTranslucent>
      <StatusBar hidden />
      <View style={styles.fond}>
        {echec ? (
          <View style={styles.message}>
            <Text style={styles.titre}>La visite s'est interrompue</Text>
            <Text style={styles.texte}>Vérifie ta connexion, puis entre à nouveau. Tes musées sont conservés.</Text>
            <Pressable onPress={recommencer} style={styles.reprendre} accessibilityRole="button">
              <Text style={styles.reprendreTexte}>Entrer à nouveau</Text>
            </Pressable>
          </View>
        ) : (
          <WebView
            key={essai}
            ref={page}
            source={source}
            style={styles.page}
            onMessage={(e) => surMessage(e.nativeEvent.data)}
            injectedJavaScriptBeforeContentLoaded={marges}
            injectedJavaScript={marges}
            onLoadStart={() => setPret(false)}
            onError={interrompre}
            onContentProcessDidTerminate={interrompre}
            onRenderProcessGone={interrompre}
            // Les liens des crédits (sources, licences) s'ouvrent dans le navigateur, la visite reste en place
            setSupportMultipleWindows={false}
            onShouldStartLoadWithRequest={({ url }) => {
              if (url.startsWith(SITE) || url.startsWith('about:')) return true;
              void Linking.openURL(url).catch(() => {});
              return false;
            }}
            startInLoadingState
            renderLoading={() => (
              <View style={[StyleSheet.absoluteFill, styles.attente]}>
                <ActivityIndicator color={colors.accent} />
              </View>
            )}
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            bounces={false}
            overScrollMode="never"
            contentInsetAdjustmentBehavior="never"
            textZoom={100}
          />
        )}
        {/* Tant que la salle n'est pas prête, la page n'affiche pas encore son propre bouton */}
        {pret ? null : (
          <Pressable onPress={onFermer} style={[styles.quitter, { top: haut + 14 }]} accessibilityRole="button" accessibilityLabel="Quitter le musée">
            <Ionicons name="close" size={22} color={colors.textPrimary} />
          </Pressable>
        )}
      </View>

      <ArtworkDetail
        artwork={oeuvre}
        onClose={() => setOeuvre(null)}
        note={oeuvre ? notes[oeuvre.id] ?? 0 : 0}
        onChangeNote={(note) => oeuvre && setNote(oeuvre.id, note)}
        favori={oeuvre ? favoris[oeuvre.id] ?? false : false}
        onToggleFavori={() => oeuvre && toggleFavori(oeuvre.id)}
        onNavigateTab={(tab) => {
          setOeuvre(null);
          onFermer();
          aller(tab);
        }}
        onOuvrirBoutique={(artworkId) => {
          setOeuvre(null);
          onFermer();
          aller('Carnet', { screen: 'Boutique', params: { artworkId } });
        }}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: colors.background },
  page: { flex: 1, backgroundColor: colors.background },
  attente: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  quitter: { position: 'absolute', left: 14, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.stone },
  message: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 36 },
  titre: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32, color: colors.textPrimary, textAlign: 'center' },
  texte: { marginTop: 10, fontFamily: fonts.ui, fontSize: 15, lineHeight: 21, color: colors.textSecondary, textAlign: 'center' },
  reprendre: { marginTop: 24, minHeight: 48, paddingHorizontal: 26, borderRadius: 24, justifyContent: 'center', backgroundColor: colors.accent },
  reprendreTexte: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: '#FFFFFF' },
});
