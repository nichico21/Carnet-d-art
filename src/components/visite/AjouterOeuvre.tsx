import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ARTWORKS } from '../../data/artworks.generated';
import { Artwork } from '../../types/artwork';
import { chercherOeuvres } from '../../visites/visites';
import { ArtworkCover } from '../ArtworkCover';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';

interface Props {
  visible: boolean;
  /** Les œuvres déjà dans la visite : on ne les propose pas. */
  exclues: ReadonlySet<string>;
  onFermer: () => void;
  onChoisir: (oeuvre: Artwork) => void;
  /** Une œuvre absente du catalogue : on ne garde que son titre et son artiste. */
  onLibre: (titre: string, artiste: string) => void;
}

/** Ajouter une œuvre à la visite : la chercher dans le catalogue, ou la saisir à la main si elle n'y est pas. */
export function AjouterOeuvre({ visible, exclues, onFermer, onChoisir, onLibre }: Props) {
  const insets = useSafeAreaInsets();
  const [saisie, setSaisie] = useState('');
  const [titre, setTitre] = useState('');
  const [artiste, setArtiste] = useState('');
  const resultats = useMemo(() => chercherOeuvres(saisie, ARTWORKS, { exclues }), [saisie, exclues]);

  const fermer = () => {
    setSaisie('');
    setTitre('');
    setArtiste('');
    onFermer();
  };
  const ajouterLibre = () => {
    if (!titre.trim()) return;
    onLibre(titre, artiste);
    fermer();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={fermer} statusBarTranslucent>
      <View style={[styles.container, { paddingTop: insets.top + 8 }]}>
        <View style={styles.entete}>
          <Text style={styles.titre}>Ajouter une œuvre</Text>
          <Pressable onPress={fermer} hitSlop={10} accessibilityRole="button" accessibilityLabel="Fermer">
            <Ionicons name="close" size={26} color={colors.textPrimary} />
          </Pressable>
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.contenu}>
          <Text style={styles.etiquette}>Dans le catalogue</Text>
          <TextInput style={styles.champ} value={saisie} onChangeText={setSaisie} placeholder="Titre ou artiste" placeholderTextColor={colors.textSecondary} autoCorrect={false} />
          {saisie.trim() && resultats.length === 0 ? <Text style={styles.vide}>Aucune œuvre ne correspond.</Text> : null}
          {resultats.map((a) => (
            <Pressable
              key={a.id}
              style={styles.resultat}
              onPress={() => {
                onChoisir(a);
                fermer();
              }}
              accessibilityRole="button"
            >
              <View style={styles.miniature}>
                <ArtworkCover artwork={a} />
              </View>
              <View style={styles.textes}>
                <Text style={styles.resultatTitre} numberOfLines={2}>
                  {a.titre}
                </Text>
                <Text style={styles.resultatArtiste} numberOfLines={1}>
                  {a.artiste}
                </Text>
              </View>
              <Ionicons name="add-circle-outline" size={22} color={colors.accent} />
            </Pressable>
          ))}

          <Text style={[styles.etiquette, styles.separe]}>Une œuvre absente du catalogue ?</Text>
          <TextInput style={styles.champ} value={titre} onChangeText={setTitre} placeholder="Titre de l'œuvre" placeholderTextColor={colors.textSecondary} />
          <TextInput style={[styles.champ, styles.champSuivant]} value={artiste} onChangeText={setArtiste} placeholder="Artiste (facultatif)" placeholderTextColor={colors.textSecondary} />
          <Pressable style={[styles.bouton, !titre.trim() && styles.boutonInactif]} onPress={ajouterLibre} disabled={!titre.trim()} accessibilityRole="button">
            <Text style={styles.boutonTexte}>Ajouter à la visite</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  entete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12 },
  titre: { fontFamily: fonts.display, fontSize: 28, color: colors.textPrimary },
  contenu: { paddingHorizontal: 20, paddingBottom: 40 },
  etiquette: { marginTop: 8, marginBottom: 8, fontFamily: fonts.uiMedium, fontSize: 14, color: colors.textSecondary },
  separe: { marginTop: 28 },
  champ: { height: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, backgroundColor: colors.surface, fontFamily: fonts.ui, fontSize: 15, color: colors.textPrimary },
  champSuivant: { marginTop: 10 },
  vide: { marginTop: 14, fontFamily: fonts.ui, fontSize: 14, color: colors.textSecondary },
  resultat: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  miniature: { width: 52, height: 52, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.stone },
  textes: { flex: 1 },
  resultatTitre: { fontFamily: fonts.uiSemiBold, fontSize: 15, lineHeight: 20, color: colors.textPrimary },
  resultatArtiste: { marginTop: 1, fontFamily: fonts.ui, fontSize: 13, color: colors.textSecondary },
  bouton: { marginTop: 14, height: 48, borderRadius: 12, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  boutonInactif: { opacity: 0.4 },
  boutonTexte: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: '#FFFFFF' },
});
