import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { collectionsDeLOeuvre } from '../../collections/collections';
import { storeCollections, useCollections } from '../../store/collections';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { NomCollection } from './NomCollection';

/** « Ranger dans une collection » : coche les collections qui contiennent l'œuvre, ou en crée une nouvelle avec elle. */
export function RangerDansCollection({ visible, idOeuvre, onFermer }: { visible: boolean; idOeuvre: string | null; onFermer: () => void }) {
  const { collections } = useCollections();
  const [creation, setCreation] = useState(false);
  const rangees = idOeuvre ? new Set(collectionsDeLOeuvre(collections, idOeuvre)) : new Set<string>();

  return (
    <Modal visible={visible && idOeuvre !== null} transparent animationType="slide" onRequestClose={onFermer} statusBarTranslucent>
      <Pressable style={styles.fond} onPress={onFermer}>
        <Pressable style={styles.feuille} onPress={() => {}}>
          <View style={styles.poignee} />
          <Text style={styles.titre}>Ranger dans une collection</Text>

          <ScrollView style={styles.liste} showsVerticalScrollIndicator={false}>
            <Pressable style={styles.ligne} onPress={() => setCreation(true)} accessibilityRole="button" accessibilityLabel="Créer une collection">
              <View style={[styles.pastille, styles.pastilleNouvelle]}>
                <Ionicons name="add" size={22} color={colors.accent} />
              </View>
              <Text style={[styles.nom, { color: colors.accent }]}>Nouvelle collection</Text>
            </Pressable>

            {collections.map((c) => {
              const dedans = rangees.has(c.id);
              return (
                <Pressable key={c.id} style={styles.ligne} onPress={() => idOeuvre && void storeCollections.basculerOeuvre(c.id, idOeuvre)} accessibilityRole="checkbox" accessibilityState={{ checked: dedans }} accessibilityLabel={c.nom}>
                  <View style={styles.pastille}>
                    <Ionicons name="images-outline" size={20} color={colors.textSecondary} />
                  </View>
                  <View style={styles.textes}>
                    <Text style={styles.nom} numberOfLines={1}>
                      {c.nom}
                    </Text>
                    <Text style={styles.detail}>{c.oeuvresIds.length <= 1 ? `${c.oeuvresIds.length} œuvre` : `${c.oeuvresIds.length} œuvres`}</Text>
                  </View>
                  <Ionicons name={dedans ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={dedans ? colors.accent : colors.border} />
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable style={styles.termine} onPress={onFermer} accessibilityRole="button">
            <Text style={styles.termineTexte}>Terminé</Text>
          </Pressable>
        </Pressable>
      </Pressable>

      <NomCollection
        visible={creation}
        titre="Nouvelle collection"
        libelleBouton="Créer et ranger"
        onFermer={() => setCreation(false)}
        onValider={async (nom) => {
          const r = await storeCollections.creer(nom, idOeuvre ?? undefined);
          if (!r.ok) return r.erreur === 'doublon' ? 'Tu as déjà une collection de ce nom.' : 'Donne un nom à ta collection.';
          setCreation(false);
          return null;
        }}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  feuille: { maxHeight: '75%', paddingHorizontal: 20, paddingBottom: 28, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: colors.background },
  poignee: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginTop: 10, backgroundColor: colors.border },
  titre: { marginTop: 14, fontFamily: fonts.uiSemiBold, fontSize: 18, color: colors.textPrimary },
  liste: { marginTop: 8 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58 },
  pastille: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.stone },
  pastilleNouvelle: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.accent, backgroundColor: colors.surface },
  textes: { flex: 1 },
  nom: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.textPrimary },
  detail: { fontFamily: fonts.ui, fontSize: 13, color: colors.textSecondary },
  termine: { marginTop: 10, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  termineTexte: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: '#FFFFFF' },
});
