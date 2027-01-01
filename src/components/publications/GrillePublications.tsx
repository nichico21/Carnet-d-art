import React from 'react';
import { Modal, Pressable, ScrollView, StatusBar, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Publication } from '../../publications/publications';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { CartePublication } from './CartePublication';
import { PhotoCadree } from './PhotoCadree';

const COLONNES = 3;
const ECART = 2;

/** Des carrés bord à bord, comme la recherche d'Instagram. `onOuvrir` reçoit les publications, en commençant par celle touchée. */
export function GrillePublications({ publications, onOuvrir }: { publications: readonly Publication[]; onOuvrir: (publications: Publication[]) => void }) {
  const { width } = useWindowDimensions();
  const cote = Math.floor((width - (COLONNES - 1) * ECART) / COLONNES);
  return (
    <View style={styles.grille}>
      {publications.map((p, i) => (
        <Pressable
          key={p.id}
          style={[styles.carre, { width: cote, height: cote }]}
          onPress={() => onOuvrir([...publications.slice(i), ...publications.slice(0, i)])}
          accessibilityRole="button"
          accessibilityLabel={`Ouvrir la publication de ${p.auteur.nom}`}
        >
          <PhotoCadree photo={p.photos[0]} width={p.photos.some((x) => 'oeuvre' in x && x.cadrage) ? 1200 : 500} />
          {p.photos.length > 1 ? <Ionicons name="copy" size={16} color="#FFFFFF" style={styles.plusieurs} /> : null}
        </Pressable>
      ))}
    </View>
  );
}

/** Les publications en plein écran : celle qu'on a touchée, puis les autres en faisant défiler. */
export function PublicationsModal({ publications, onClose }: { publications: readonly Publication[] | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const haut = Math.max(insets.top, StatusBar.currentHeight ?? 0);
  return (
    <Modal visible={publications !== null} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.page, { paddingTop: haut }]}>
        <View style={styles.entete}>
          <Pressable onPress={onClose} hitSlop={10} style={styles.retour} accessibilityRole="button" accessibilityLabel="Retour">
            <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
          </Pressable>
          <Text style={styles.titre}>Publications</Text>
          <View style={styles.retour} />
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}>
          {publications?.map((p) => <CartePublication key={p.id} publication={p} />)}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  grille: { flexDirection: 'row', flexWrap: 'wrap', gap: ECART },
  carre: { overflow: 'hidden', backgroundColor: colors.stone },
  plusieurs: { position: 'absolute', top: 7, right: 7 },
  page: { flex: 1, backgroundColor: colors.surface },
  entete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 50, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  retour: { width: 32 },
  titre: { fontFamily: fonts.display, fontSize: 21, color: colors.textPrimary },
});
