import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { LONGUEUR_MAX_NOM } from '../../collections/collections';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';

/**
 * Une petite fenêtre pour donner un nom à une collection (création ou renommage).
 * `onValider` retourne un message d'erreur à afficher, ou null si tout s'est bien passé.
 */
export function NomCollection({ visible, titre, valeurInitiale = '', libelleBouton, onFermer, onValider }: { visible: boolean; titre: string; valeurInitiale?: string; libelleBouton: string; onFermer: () => void; onValider: (nom: string) => Promise<string | null> }) {
  const [nom, setNom] = useState(valeurInitiale);
  const [erreur, setErreur] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    if (visible) {
      setNom(valeurInitiale);
      setErreur(null);
    }
  }, [visible, valeurInitiale]);

  const valider = async () => {
    if (occupe) return;
    setOccupe(true);
    const message = await onValider(nom);
    setOccupe(false);
    if (message) setErreur(message);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onFermer} statusBarTranslucent>
      <Pressable style={styles.fond} onPress={onFermer}>
        <Pressable style={styles.carte} onPress={() => {}}>
          <Text style={styles.titre}>{titre}</Text>
          <TextInput
            style={styles.champ}
            value={nom}
            onChangeText={(t) => {
              setNom(t);
              setErreur(null);
            }}
            placeholder="Nom de la collection"
            placeholderTextColor={colors.textSecondary}
            maxLength={LONGUEUR_MAX_NOM}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={() => void valider()}
          />
          {erreur ? <Text style={styles.erreur}>{erreur}</Text> : null}
          <View style={styles.boutons}>
            <Pressable style={[styles.bouton, styles.boutonSecondaire]} onPress={onFermer} accessibilityRole="button">
              <Text style={styles.texteSecondaire}>Annuler</Text>
            </Pressable>
            <Pressable style={[styles.bouton, !nom.trim() && styles.boutonInactif]} onPress={() => void valider()} disabled={!nom.trim()} accessibilityRole="button">
              <Text style={styles.textePrimaire}>{libelleBouton}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', paddingTop: 120, paddingHorizontal: 24 },
  carte: { width: '100%', maxWidth: 420, padding: 20, borderRadius: 20, backgroundColor: colors.background },
  titre: { fontFamily: fonts.uiSemiBold, fontSize: 18, color: colors.textPrimary },
  champ: { marginTop: 14, height: 46, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, fontFamily: fonts.ui, fontSize: 16, color: colors.textPrimary },
  erreur: { marginTop: 8, fontFamily: fonts.ui, fontSize: 13, color: colors.negative },
  boutons: { flexDirection: 'row', gap: 10, marginTop: 18 },
  bouton: { flex: 1, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  boutonSecondaire: { backgroundColor: colors.stone },
  boutonInactif: { opacity: 0.45 },
  textePrimaire: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: '#FFFFFF' },
  texteSecondaire: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.textPrimary },
});
