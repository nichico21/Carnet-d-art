import React, { useEffect, useState } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Commentaire } from '../../publications/publications';
import { useProfilLocal } from '../../store/profilStore';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { Avatar } from '../oeuvre/Avatar';

interface Props {
  visible: boolean;
  commentaires: readonly Commentaire[];
  /** Les commentaires de l'utilisateur, affichés à la suite. */
  miens: readonly string[];
  onEnvoyer: (texte: string) => void;
  onFermer: () => void;
}

/** La feuille qui monte du bas : les commentaires d'une publication, et un champ pour en ajouter un. */
export function CommentairesModal({ visible, commentaires, miens, onEnvoyer, onFermer }: Props) {
  const insets = useSafeAreaInsets();
  const { infos, photo } = useProfilLocal();
  const [texte, setTexte] = useState('');
  const [clavier, setClavier] = useState(0);
  const lignes = [...commentaires, ...miens.map((texte) => ({ auteur: { nom: infos.nom || 'Moi', photo }, texte }))];

  useEffect(() => {
    const ouvre = Keyboard.addListener('keyboardDidShow', (e) => setClavier(e.endCoordinates.height));
    const ferme = Keyboard.addListener('keyboardDidHide', () => setClavier(0));
    return () => {
      ouvre.remove();
      ferme.remove();
    };
  }, []);

  const envoyer = () => {
    if (!texte.trim()) return;
    onEnvoyer(texte.trim());
    setTexte('');
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onFermer} statusBarTranslucent>
      <Pressable style={styles.fond} onPress={onFermer} accessibilityLabel="Fermer les commentaires" />
      <View style={[styles.feuille, { paddingBottom: clavier > 0 ? clavier + 10 : insets.bottom + 10 }]}>
        <View style={styles.entete}>
          <Text style={styles.titre}>Commentaires</Text>
          <Pressable onPress={onFermer} hitSlop={10} accessibilityRole="button" accessibilityLabel="Fermer">
            <Ionicons name="close" size={22} color={colors.textPrimary} />
          </Pressable>
        </View>
        <ScrollView style={styles.liste} keyboardShouldPersistTaps="handled">
          {lignes.length === 0 ? <Text style={styles.vide}>Aucun commentaire pour l’instant. Lance la conversation !</Text> : null}
          {lignes.map((c, i) => (
            <View key={i} style={styles.ligne}>
              <Avatar uri={c.auteur.photo} nom={c.auteur.nom} taille={32} />
              <Text style={styles.commentaire}>
                <Text style={styles.auteur}>{c.auteur.nom}</Text> {c.texte}
              </Text>
            </View>
          ))}
        </ScrollView>
        <View style={styles.saisie}>
          <TextInput value={texte} onChangeText={setTexte} placeholder="Ajouter un commentaire…" placeholderTextColor={colors.textSecondary} style={styles.champ} maxLength={500} returnKeyType="send" onSubmitEditing={envoyer} />
          <Pressable onPress={envoyer} disabled={!texte.trim()} hitSlop={8} accessibilityRole="button">
            <Text style={[styles.publier, !texte.trim() && styles.publierInactif]}>Publier</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: 'rgba(23,21,19,0.45)' },
  feuille: { marginTop: -24, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: colors.surface },
  entete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.border },
  titre: { fontFamily: fonts.display, fontSize: 21, color: colors.textPrimary },
  liste: { maxHeight: 320, paddingHorizontal: 20 },
  vide: { paddingVertical: 24, fontFamily: fonts.ui, fontSize: 14, color: colors.textSecondary },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  commentaire: { flex: 1, fontFamily: fonts.ui, fontSize: 14, lineHeight: 19, color: colors.textPrimary },
  auteur: { fontFamily: fonts.uiSemiBold },
  saisie: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8, marginHorizontal: 20, paddingHorizontal: 16, borderRadius: 22, backgroundColor: colors.stone },
  champ: { flex: 1, height: 44, fontFamily: fonts.ui, fontSize: 14, color: colors.textPrimary },
  publier: { fontFamily: fonts.uiSemiBold, fontSize: 14, color: colors.accent },
  publierInactif: { opacity: 0.4 },
});
