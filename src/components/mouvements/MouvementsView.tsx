import React, { useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FacetteValeur } from '../../data/artworks.generated';
import { OrdreMouvements, ficheDe, listeMouvements } from '../../mouvements/mouvements';
import { Artwork } from '../../types/artwork';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { ArtworkCover } from '../ArtworkCover';
import { RechercheOeuvres } from '../RechercheOeuvres';
import { BarreListe, TextesListe } from '../TriOeuvres';

const MARGE = 20;
const ECART = 12;

const TEXTES: TextesListe<OrdreMouvements> = {
  singulier: 'mouvement',
  pluriel: 'mouvements',
  trier: 'Trier les mouvements',
  rechercher: 'Rechercher un mouvement',
  ordres: [
    { valeur: 'alphabetique', libelle: 'Ordre alphabétique', court: 'A – Z' },
    { valeur: 'ancien', libelle: 'Du plus ancien au plus récent', court: "Anciens d'abord" },
    { valeur: 'recent', libelle: 'Du plus récent au plus ancien', court: "Récents d'abord" },
  ],
};

interface Props {
  mouvements: readonly string[];
  artworks: readonly Artwork[];
  facettes: readonly FacetteValeur[];
  onOuvrir: (mouvement: string) => void;
}

/**
 * La vue « Mouvements » du catalogue : un carré par mouvement, deux par ligne, illustré par une œuvre quand elle a été
 * choisie (src/mouvements/fiches.ts). Toucher un carré ouvre la fiche du mouvement.
 */
export function MouvementsView({ mouvements, artworks, facettes, onOuvrir }: Props) {
  const { width } = useWindowDimensions();
  const largeur = Math.floor((width - 2 * MARGE - ECART) / 2);
  const [ordre, setOrdre] = useState<OrdreMouvements>('alphabetique');
  const [recherche, setRecherche] = useState('');
  const [rechercheOuverte, setRechercheOuverte] = useState(false);
  const liste = useRef<FlatList<string>>(null);

  const visibles = useMemo(() => listeMouvements(mouvements, ordre, recherche), [mouvements, ordre, recherche]);
  const nombres = useMemo(() => new Map(facettes.map((f) => [f.valeur, f.nombre] as const)), [facettes]);
  const illustrations = useMemo(() => {
    const parId = new Map(artworks.map((a) => [a.id, a] as const));
    return new Map(mouvements.map((m) => [m, parId.get(ficheDe(m).illustration ?? '')] as const));
  }, [mouvements, artworks]);

  const enHaut = () => liste.current?.scrollToOffset({ offset: 0, animated: false });

  return (
    <View style={styles.conteneur}>
      <BarreListe
        textes={TEXTES}
        nombre={visibles.length}
        ordre={ordre}
        onChange={(o) => {
          setOrdre(o);
          enHaut();
        }}
        onRecherche={() => {
          if (rechercheOuverte) setRecherche('');
          setRechercheOuverte(!rechercheOuverte);
          enHaut();
        }}
        rechercheActive={rechercheOuverte}
      />
      {rechercheOuverte ? (
        <RechercheOeuvres
          valeur={recherche}
          onChange={(t) => {
            setRecherche(t);
            enHaut();
          }}
          invite={TEXTES.rechercher}
          autoFocus
        />
      ) : null}

      <FlatList
        ref={liste}
        data={visibles}
        numColumns={2}
        keyExtractor={(m) => m}
        columnWrapperStyle={styles.ligne}
        contentContainerStyle={styles.liste}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListEmptyComponent={<Text style={styles.vide}>Aucun mouvement ne correspond à « {recherche.trim()} ».</Text>}
        renderItem={({ item }) => {
          const illustration = illustrations.get(item);
          const nombre = nombres.get(item) ?? 0;
          return (
            <Pressable style={{ width: largeur }} onPress={() => onOuvrir(item)} accessibilityRole="button" accessibilityLabel={`Ouvrir la fiche ${item}`}>
              <View style={[styles.carre, { width: largeur, height: largeur }]}>
                {illustration ? <ArtworkCover artwork={illustration} /> : <Ionicons name="color-palette-outline" size={30} color={colors.textSecondary} style={styles.icone} />}
              </View>
              <Text style={styles.nom} numberOfLines={2}>
                {item}
              </Text>
              <Text style={styles.detail}>{nombre === 0 ? 'Aucune œuvre pour l’instant' : nombre === 1 ? '1 œuvre' : `${nombre} œuvres`}</Text>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  conteneur: { flex: 1 },
  liste: { paddingBottom: 24 },
  ligne: { gap: ECART, paddingHorizontal: MARGE, marginBottom: 16 },
  carre: { overflow: 'hidden', backgroundColor: colors.stone, alignItems: 'center', justifyContent: 'center' },
  icone: { opacity: 0.5 },
  nom: { marginTop: 8, fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.textPrimary },
  detail: { marginTop: 1, fontFamily: fonts.ui, fontSize: 13, color: colors.textSecondary },
  vide: { marginTop: 40, paddingHorizontal: 32, fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, textAlign: 'center', color: colors.textSecondary },
});
