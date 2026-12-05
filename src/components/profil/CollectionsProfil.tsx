import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Collection, oeuvresDeLaCollection } from '../../collections/collections';
import { ARTWORKS } from '../../data/artworks.generated';
import { storeCollections } from '../../store/collections';
import { Artwork } from '../../types/artwork';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { ArtworkCover } from '../ArtworkCover';
import { NomCollection } from '../collections/NomCollection';

const MARGE = 20;
const ECART = 12;

const MESSAGES = { vide: 'Donne un nom à ta collection.', doublon: 'Tu as déjà une collection de ce nom.' } as const;

/** L'onglet « Mes collections » : des albums, avec en couverture la dernière œuvre rangée dedans. */
export function CollectionsProfil({ collections, onOuvrir }: { collections: readonly Collection[]; onOuvrir: (idCollection: string) => void }) {
  const { width } = useWindowDimensions();
  const [creation, setCreation] = useState(false);
  const parId = useMemo(() => new Map<string, Artwork>(ARTWORKS.map((a) => [a.id, a])), []);
  const largeur = Math.floor((width - 2 * MARGE - ECART) / 2);

  return (
    <View style={styles.grille}>
      <Pressable style={[styles.carte, { width: largeur }]} onPress={() => setCreation(true)} accessibilityRole="button" accessibilityLabel="Créer une collection">
        <View style={[styles.couverture, styles.nouvelle, { width: largeur, height: largeur }]}>
          <Ionicons name="add-circle-outline" size={34} color={colors.accent} />
        </View>
        <Text style={styles.nom}>Nouvelle collection</Text>
      </Pressable>

      {collections.map((c) => {
        const oeuvres = oeuvresDeLaCollection(c, parId);
        const couverture = oeuvres.find((o) => o.imageUrl) ?? oeuvres[0];
        return (
          <Pressable key={c.id} style={[styles.carte, { width: largeur }]} onPress={() => onOuvrir(c.id)} accessibilityRole="button" accessibilityLabel={`Ouvrir la collection ${c.nom}`}>
            <View style={[styles.couverture, { width: largeur, height: largeur }]}>{couverture ? <ArtworkCover artwork={couverture} width={500} /> : <Ionicons name="images-outline" size={30} color={colors.textSecondary} />}</View>
            <Text style={styles.nom} numberOfLines={1}>
              {c.nom}
            </Text>
            <Text style={styles.detail}>{oeuvres.length === 0 ? 'Vide' : oeuvres.length === 1 ? '1 œuvre' : `${oeuvres.length} œuvres`}</Text>
          </Pressable>
        );
      })}

      <NomCollection
        visible={creation}
        titre="Nouvelle collection"
        libelleBouton="Créer"
        onFermer={() => setCreation(false)}
        onValider={async (nom) => {
          const r = await storeCollections.creer(nom);
          if (!r.ok) return MESSAGES[r.erreur];
          setCreation(false);
          return null;
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  grille: { flexDirection: 'row', flexWrap: 'wrap', gap: ECART, paddingHorizontal: MARGE },
  carte: {},
  couverture: { borderRadius: 16, overflow: 'hidden', backgroundColor: colors.stone, alignItems: 'center', justifyContent: 'center' },
  nouvelle: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.accent, backgroundColor: colors.surface },
  nom: { marginTop: 8, fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.textPrimary },
  detail: { marginTop: 1, fontFamily: fonts.ui, fontSize: 13, color: colors.textSecondary },
});
