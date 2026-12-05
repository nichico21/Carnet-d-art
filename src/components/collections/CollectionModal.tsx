import React, { useMemo, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StatusBar, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { oeuvresDeLaCollection } from '../../collections/collections';
import { ARTWORKS } from '../../data/artworks.generated';
import { storeCollections, useCollections } from '../../store/collections';
import { Artwork } from '../../types/artwork';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { ArtworkCover } from '../ArtworkCover';
import { NomCollection } from './NomCollection';

const MARGE = 20;
const ECART = 12;

/** Le contenu d'une collection : ses œuvres, avec de quoi la renommer, la supprimer ou en retirer une œuvre. */
export function CollectionModal({ idCollection, onClose, onOuvrirOeuvre }: { idCollection: string | null; onClose: () => void; onOuvrirOeuvre: (o: Artwork) => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { collections } = useCollections();
  const [renommage, setRenommage] = useState(false);
  const parId = useMemo(() => new Map<string, Artwork>(ARTWORKS.map((a) => [a.id, a])), []);
  const collection = idCollection ? collections.find((c) => c.id === idCollection) ?? null : null;
  const oeuvres = collection ? oeuvresDeLaCollection(collection, parId) : [];
  const haut = Math.max(insets.top, StatusBar.currentHeight ?? 0);
  const largeur = Math.floor((width - 2 * MARGE - ECART) / 2);

  const supprimer = () => {
    if (!collection) return;
    Alert.alert(`Supprimer « ${collection.nom} » ?`, 'Les œuvres restent dans ton carnet : seule la collection disparaît.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          void storeCollections.supprimer(collection.id);
          onClose();
        },
      },
    ]);
  };

  return (
    <Modal visible={collection !== null} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.fond}>
        <View style={[styles.entete, { paddingTop: haut + 10 }]}>
          <Pressable onPress={onClose} hitSlop={10} style={styles.bouton} accessibilityRole="button" accessibilityLabel="Fermer">
            <Ionicons name="chevron-down" size={24} color={colors.textPrimary} />
          </Pressable>
          <View style={styles.titres}>
            <Text style={styles.titre} numberOfLines={1}>
              {collection?.nom}
            </Text>
            <Text style={styles.sousTitre}>{oeuvres.length === 0 ? 'Aucune œuvre' : oeuvres.length === 1 ? '1 œuvre' : `${oeuvres.length} œuvres`}</Text>
          </View>
          <Pressable onPress={() => setRenommage(true)} hitSlop={10} style={styles.bouton} accessibilityRole="button" accessibilityLabel="Renommer la collection">
            <Ionicons name="pencil-outline" size={20} color={colors.textPrimary} />
          </Pressable>
          <Pressable onPress={supprimer} hitSlop={10} style={styles.bouton} accessibilityRole="button" accessibilityLabel="Supprimer la collection">
            <Ionicons name="trash-outline" size={20} color={colors.negative} />
          </Pressable>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.contenu}>
          {oeuvres.length === 0 ? (
            <Text style={styles.vide}>Cette collection est vide. Ouvre une œuvre et range-la ici avec le bouton « Ranger dans une collection ».</Text>
          ) : (
            <View style={styles.grille}>
              {oeuvres.map((o) => (
                <View key={o.id} style={{ width: largeur }}>
                  <Pressable onPress={() => onOuvrirOeuvre(o)} accessibilityRole="button" accessibilityLabel={o.titre}>
                    <View style={[styles.image, { width: largeur, height: Math.round(largeur * 1.15) }]}>
                      <ArtworkCover artwork={o} width={500} />
                    </View>
                    <Text style={styles.oeuvreTitre} numberOfLines={2}>
                      {o.titre}
                    </Text>
                    <Text style={styles.oeuvreMeta} numberOfLines={1}>
                      {o.artiste}
                    </Text>
                  </Pressable>
                  <Pressable style={styles.retirer} onPress={() => collection && void storeCollections.retirerOeuvre(collection.id, o.id)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Retirer ${o.titre} de la collection`}>
                    <Ionicons name="close" size={16} color="#FFFFFF" />
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </ScrollView>

        <NomCollection
          visible={renommage}
          titre="Renommer la collection"
          valeurInitiale={collection?.nom ?? ''}
          libelleBouton="Enregistrer"
          onFermer={() => setRenommage(false)}
          onValider={async (nom) => {
            if (!collection) return null;
            const ok = await storeCollections.renommer(collection.id, nom);
            if (!ok) return nom.trim() ? 'Tu as déjà une collection de ce nom.' : 'Donne un nom à ta collection.';
            setRenommage(false);
            return null;
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: colors.background },
  entete: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: MARGE, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  bouton: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  titres: { flex: 1 },
  titre: { fontFamily: fonts.display, fontSize: 22, color: colors.textPrimary },
  sousTitre: { fontFamily: fonts.ui, fontSize: 13, color: colors.textSecondary },
  contenu: { padding: MARGE, paddingBottom: 60 },
  vide: { fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  grille: { flexDirection: 'row', flexWrap: 'wrap', gap: ECART },
  image: { borderRadius: 14, overflow: 'hidden', backgroundColor: colors.stone },
  oeuvreTitre: { marginTop: 8, fontFamily: fonts.uiSemiBold, fontSize: 13, lineHeight: 17, color: colors.textPrimary },
  oeuvreMeta: { marginTop: 1, fontFamily: fonts.ui, fontSize: 12, color: colors.textSecondary },
  retirer: { position: 'absolute', top: 8, right: 8, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.55)' },
});
