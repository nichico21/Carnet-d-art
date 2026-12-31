import React, { useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Artiste } from '../../types/artiste';
import { Artwork } from '../../types/artwork';
import { FacetteValeur } from '../../data/artworks.generated';
import {
  artistesSansFiche,
  facettes,
  filtrerArtistes,
  FiltresArtistes,
  indexerOeuvres,
  libelleDates,
  normaliserTexte,
  oeuvreDeRepli,
  trierParNaissance,
} from '../../artistes/artistes';
import { largeurVignette } from '../../musees/musees';
import { melanger, OrdreOeuvres } from '../../oeuvres/tri';
import { useCarnet } from '../../store/CarnetContext';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { BarreFiltres, MenuFiltre } from '../FilterBar';
import { RechercheOeuvres } from '../RechercheOeuvres';
import { TriOeuvres } from '../TriOeuvres';
import { DegradeSombre } from './DegradeSombre';
import { PortraitArtiste } from './PortraitArtiste';

interface Props {
  /** Fiches artistes publiées (ARTISTES). */
  artistes: Artiste[];
  artworks: Artwork[];
  /** Artistes du catalogue d'œuvres (FACETTES.artistes), pour ceux qui n'ont pas encore de fiche. */
  facettesArtistes: FacetteValeur[];
  onOuvrirArtiste: (artiste: Artiste) => void;
  /** Un artiste du catalogue sans fiche : on affiche ses œuvres. */
  onSelectArtisteCatalogue: (nom: string) => void;
}

const COLONNES = 3;
/** Marge de chaque côté de la grille et espace entre deux vignettes, en points. */
const MARGE_GRILLE = 10;
const ECART = 5;
/** Hauteur d'une vignette par rapport à sa largeur. */
const PROPORTION_VIGNETTE = 156 / 118;
/** Largeur demandée pour les portraits : les fiches les ont en 1200, bien trop pour une vignette. */
const LARGEUR_PORTRAIT = 500;
const MAX_AUTRES = 80;
const MAX_AUTRES_RECHERCHE = 20;

interface VignetteProps {
  artiste: Artiste;
  oeuvre?: Artwork;
  largeur: number;
  favori: boolean;
  onPress: () => void;
  onToggleFavori: () => void;
}

/** Vignette d'un artiste : son portrait, son nom et ses dates en bas, un cœur en haut à droite. */
function VignetteArtiste({ artiste, oeuvre, largeur, favori, onPress, onToggleFavori }: VignetteProps) {
  const dates = libelleDates(artiste);
  const hauteur = Math.round(largeur * PROPORTION_VIGNETTE);
  return (
    <Pressable style={[styles.vignette, { width: largeur, height: hauteur }]} onPress={onPress}>
      <PortraitArtiste nom={artiste.nom} imageUrl={artiste.imageUrl?.replace(/([?&]width=)\d+/, `$1${LARGEUR_PORTRAIT}`)} oeuvre={oeuvre} width={LARGEUR_PORTRAIT} />
      <DegradeSombre hauteur={Math.round(hauteur * 0.55)} />
      <Pressable
        style={styles.coeur}
        onPress={onToggleFavori}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={favori ? `Retirer ${artiste.nom} des favoris` : `Ajouter ${artiste.nom} aux favoris`}
      >
        <Ionicons name={favori ? 'heart' : 'heart-outline'} size={14} color={favori ? colors.accent : colors.textPrimary} />
      </Pressable>
      <View style={styles.vignetteTexte}>
        <Text style={styles.nom} numberOfLines={2}>{artiste.nom}</Text>
        {dates ? <Text style={styles.dates}>{dates}</Text> : null}
      </View>
    </Pressable>
  );
}

export function ArtistesView({ artistes, artworks, facettesArtistes, onOuvrirArtiste, onSelectArtisteCatalogue }: Props) {
  const { width: largeurEcran } = useWindowDimensions();
  const { artistesFavoris, toggleArtisteFavori } = useCarnet();
  const [filtres, setFiltres] = useState<FiltresArtistes>({});
  const [ordre, setOrdre] = useState<OrdreOeuvres>('aleatoire');
  const [recherche, setRecherche] = useState('');
  const [rechercheOuverte, setRechercheOuverte] = useState(false);
  const [autresOuverts, setAutresOuverts] = useState(artistes.length === 0);
  const liste = useRef<FlatList<Artiste>>(null);

  const parId = useMemo(() => indexerOeuvres(artworks), [artworks]);
  const repli = useMemo(() => new Map(artistes.map((a) => [a.id, oeuvreDeRepli(a, parId)])), [artistes, parId]);
  const autres = useMemo(() => artistesSansFiche(facettesArtistes, artistes), [facettesArtistes, artistes]);
  const menus = useMemo<MenuFiltre<keyof FiltresArtistes>[]>(
    () => [
      { cle: 'mouvement', label: 'Mouvement', valeurs: facettes(artistes, 'mouvements') },
      { cle: 'epoque', label: 'Époque', valeurs: facettes(artistes, 'epoques') },
      { cle: 'nationalite', label: 'Nationalité', valeurs: facettes(artistes, 'nationalites') },
    ],
    [artistes],
  );

  // Mélangés une seule fois : filtrer ou chercher ne change pas l'ordre des vignettes
  const melanges = useMemo(() => melanger(artistes), [artistes]);
  const ordonnes = useMemo(() => (ordre === 'aleatoire' ? melanges : trierParNaissance(artistes, ordre)), [artistes, melanges, ordre]);
  const visibles = useMemo(() => filtrerArtistes(ordonnes, filtres, recherche), [ordonnes, filtres, recherche]);

  // Les artistes sans fiche n'ont ni mouvement, ni époque, ni nationalité : un filtre les écarte
  const requete = normaliserTexte(recherche);
  const filtre = Object.values(filtres).some(Boolean);
  const autresVisibles = useMemo(() => {
    if (filtre) return [];
    if (requete === '') return autres;
    return autres.filter((f) => normaliserTexte(f.valeur).includes(requete)).slice(0, MAX_AUTRES_RECHERCHE);
  }, [autres, filtre, requete]);

  const enHaut = () => liste.current?.scrollToOffset({ offset: 0, animated: false });
  const largeur = largeurVignette(largeurEcran, COLONNES, MARGE_GRILLE, ECART);

  const lignesAutres = (max: number) =>
    autresVisibles.slice(0, max).map((f) => (
      <Pressable key={f.valeur} style={styles.autreLigne} onPress={() => onSelectArtisteCatalogue(f.valeur)}>
        <Text style={styles.autreNom} numberOfLines={1}>{f.valeur}</Text>
        <Text style={styles.autreNombre}>{f.nombre}</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
      </Pressable>
    ));

  const pied =
    autresVisibles.length === 0 ? null : requete !== '' ? (
      <View style={styles.autres}>
        <Text style={styles.autresTitre}>Dans le catalogue</Text>
        {lignesAutres(MAX_AUTRES_RECHERCHE)}
      </View>
    ) : (
      <View style={styles.autres}>
        <Pressable style={styles.autresEntete} onPress={() => setAutresOuverts(!autresOuverts)}>
          <View style={styles.autresTextes}>
            <Text style={styles.autresTitre}>Autres artistes du catalogue</Text>
            <Text style={styles.autresSousTitre}>
              {autres.length} {autres.length > 1 ? 'artistes' : 'artiste'} dont la fiche arrive bientôt
            </Text>
          </View>
          <Ionicons name={autresOuverts ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textSecondary} />
        </Pressable>
        {autresOuverts ? lignesAutres(MAX_AUTRES) : null}
      </View>
    );

  return (
    <View style={styles.conteneur}>
      <BarreFiltres
        menus={menus}
        filtres={filtres}
        onChange={(f) => {
          setFiltres(f);
          enHaut();
        }}
      />
      <TriOeuvres
        contenu="artistes"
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
          invite="Rechercher un artiste"
          autoFocus
        />
      ) : null}

      <FlatList
        ref={liste}
        data={visibles}
        numColumns={COLONNES}
        keyExtractor={(a) => a.id}
        columnWrapperStyle={styles.ligne}
        renderItem={({ item }) => (
          <VignetteArtiste
            artiste={item}
            oeuvre={repli.get(item.id)}
            largeur={largeur}
            favori={artistesFavoris[item.id] === true}
            onPress={() => onOuvrirArtiste(item)}
            onToggleFavori={() => toggleArtisteFavori(item.id)}
          />
        )}
        ListFooterComponent={pied}
        ListEmptyComponent={autresVisibles.length === 0 ? <Text style={styles.vide}>Aucun artiste ne correspond à ces critères.</Text> : null}
        showsVerticalScrollIndicator={false}
        initialNumToRender={5}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.contenu}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  conteneur: { flex: 1 },
  contenu: { paddingBottom: 32 },
  ligne: { gap: ECART, paddingHorizontal: MARGE_GRILLE, marginBottom: ECART },

  vignette: { overflow: 'hidden', backgroundColor: colors.stone },
  vignetteTexte: { position: 'absolute', left: 10, right: 10, bottom: 10 },
  nom: { fontFamily: fonts.display, fontSize: 15, lineHeight: 17, color: colors.surface },
  dates: { fontFamily: fonts.ui, fontSize: 11.5, color: colors.surface, marginTop: 2 },
  coeur: { position: 'absolute', top: 6, right: 6, width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(252,251,248,0.92)', alignItems: 'center', justifyContent: 'center' },

  autres: { marginTop: 24, paddingHorizontal: 20 },
  autresEntete: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  autresTextes: { flex: 1 },
  autresTitre: { fontFamily: fonts.display, fontSize: 22, color: colors.textPrimary },
  autresSousTitre: { fontFamily: fonts.ui, fontSize: 12.5, color: colors.textSecondary, marginTop: 2 },
  autreLigne: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  autreNom: { flex: 1, fontFamily: fonts.uiMedium, fontSize: 14.5, color: colors.textPrimary },
  autreNombre: { fontFamily: fonts.ui, fontSize: 13, color: colors.textSecondary },
  vide: { fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, color: colors.textSecondary, textAlign: 'center', marginTop: 40, paddingHorizontal: 32 },
});
