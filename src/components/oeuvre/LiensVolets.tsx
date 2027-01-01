import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { indexerOeuvres } from '../../artistes/artistes';
import { MODE_DEMO, publicationsDemo } from '../../demo/actualites';
import { Publication } from '../../publications/publications';
import { OngletsFiche } from '../OngletsFiche';
import { GrillePublications } from '../publications/GrillePublications';
import { ARTWORKS } from '../../data/artworks.generated';
import { CONTENUS_VEILLE } from '../../data/veille.generated';
import { Artwork } from '../../types/artwork';
import { ContenuVeille } from '../../types/veille';
import { contenusLies, oeuvresLiees } from '../../oeuvres/liens';
import { construireRangees } from '../../oeuvres/rangees';
import { ECART_GRILLE, RangeeOeuvres } from '../RangeeOeuvres';
import { AjoutListItem } from '../veille/AjoutListItem';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';

/** Marge de chaque côté du contenu d'un volet, en points. */
const MARGE = 20;
/** Hauteur visée d'une rangée d'œuvres liées : plus petite que dans le catalogue, ce sont des aperçus. */
const HAUTEUR_RANGEE_LIEES = 140;

// ───────────────────────────── Œuvres liées ─────────────────────────────

/**
 * Trois sous-onglets : les œuvres du même artiste, du même mouvement, de mêmes thèmes (en rangées à leurs vraies proportions).
 * Toucher une œuvre l'ouvre. Le sous-onglet ouvert au départ est le premier qui contient des œuvres.
 */
const SOUS_ONGLETS_LIEES = [
  { cle: 'artiste', titre: 'Du même artiste', vide: "Pas d'autre œuvre de cet artiste dans le catalogue pour l'instant." },
  { cle: 'mouvement', titre: 'Du même mouvement', vide: "Pas d'autre œuvre de ce mouvement pour l'instant (ou mouvement pas encore défini)." },
  { cle: 'theme', titre: 'De mêmes thèmes', vide: "Pas d'œuvre aux thèmes proches pour l'instant (ou thèmes pas encore définis)." },
] as const;
type CleLiees = (typeof SOUS_ONGLETS_LIEES)[number]['cle'];
type TitreLiees = (typeof SOUS_ONGLETS_LIEES)[number]['titre'];

export function OeuvresLieesVolet({ artwork, onOuvrir, onToucherRangee }: { artwork: Artwork; onOuvrir: (oeuvre: Artwork) => void; onToucherRangee?: () => void }) {
  const { width } = useWindowDimensions();
  const liees = useMemo(() => oeuvresLiees(artwork, ARTWORKS), [artwork]);
  const listes: Record<CleLiees, Artwork[]> = { artiste: liees.memeArtiste, mouvement: liees.memeMouvement, theme: liees.memeTheme };
  const premierOnglet = SOUS_ONGLETS_LIEES.find((s) => listes[s.cle].length > 0) ?? SOUS_ONGLETS_LIEES[0];
  const [choix, setChoix] = useState<CleLiees>(premierOnglet.cle);
  const actif = SOUS_ONGLETS_LIEES.find((s) => s.cle === choix) ?? SOUS_ONGLETS_LIEES[0];
  const liste = listes[actif.cle];

  return (
    <View>
      <OngletsFiche
        secondaire
        onglets={SOUS_ONGLETS_LIEES.map((s) => s.titre)}
        nombres={Object.fromEntries(SOUS_ONGLETS_LIEES.map((s) => [s.titre, listes[s.cle].length])) as Record<TitreLiees, number>}
        actif={actif.titre}
        onChange={(titre) => setChoix((SOUS_ONGLETS_LIEES.find((s) => s.titre === titre) ?? premierOnglet).cle)}
        onToucher={onToucherRangee}
      />
      {liste.length === 0 ? (
        <Text style={styles.vide}>{actif.vide}</Text>
      ) : (
        <View style={styles.volet}>
          <GroupeOeuvres key={actif.cle} titre="" liste={liste} largeur={width - 2 * MARGE} onOuvrir={onOuvrir} />
        </View>
      )}
    </View>
  );
}

function GroupeOeuvres({ titre, liste, largeur, onOuvrir }: { titre: string; liste: Artwork[]; largeur: number; onOuvrir: (oeuvre: Artwork) => void }) {
  const rangees = useMemo(() => construireRangees(liste, { largeur, ecart: ECART_GRILLE, hauteurCible: HAUTEUR_RANGEE_LIEES }), [liste, largeur]);
  return (
    <View style={styles.groupeLiees}>
      {titre ? <Text style={styles.titreGroupe}>{titre}</Text> : null}
      {rangees.map((r) => (
        <RangeeOeuvres key={r.key} rangee={r} ecart={ECART_GRILLE} onPressItem={onOuvrir} />
      ))}
    </View>
  );
}

// ───────────────────────────── Contenu lié ─────────────────────────────

const ONGLETS_CONTENU = ['Contenu natif', 'Contenu externe'] as const;
type OngletContenu = (typeof ONGLETS_CONTENU)[number];

/**
 * Deux sous-onglets : « Contenu natif », les publications des utilisateurs de Carnet d'art sur l'œuvre (fictives pour l'instant), et
 * « Contenu externe », les contenus de la Veille qui citent l'œuvre, puis ceux sur son artiste, puis sur son mouvement.
 */
export function ContenuLieVolet({ artwork, onOuvrir, onOuvrirPublications, onToucherRangee }: { artwork: Artwork; onOuvrir: (contenu: ContenuVeille) => void; onOuvrirPublications: (publications: Publication[]) => void; onToucherRangee?: () => void }) {
  const [sousOnglet, setSousOnglet] = useState<OngletContenu>('Contenu natif');
  const natives = useMemo(() => (MODE_DEMO ? publicationsDemo(artwork, indexerOeuvres(ARTWORKS)) : []), [artwork]);
  const lies = useMemo(() => contenusLies(artwork, CONTENUS_VEILLE), [artwork]);
  const groupes = [
    { cle: 'directs', titre: 'Lié à cette œuvre', liste: lies.directs },
    { cle: 'artiste', titre: "Sur l'artiste", liste: lies.artiste },
    { cle: 'mouvement', titre: 'Sur le mouvement', liste: lies.mouvement },
  ].filter((g) => g.liste.length > 0);

  const nbExternes = groupes.reduce((n, g) => n + g.liste.length, 0);

  return (
    <View>
      <OngletsFiche
        secondaire
        onglets={ONGLETS_CONTENU}
        nombres={{ 'Contenu natif': natives.length, 'Contenu externe': nbExternes }}
        actif={sousOnglet}
        onChange={setSousOnglet}
        onToucher={onToucherRangee}
      />
      {sousOnglet === 'Contenu externe' ? (
        nbExternes === 0 ? (
          <Text style={styles.vide}>Aucun article, podcast ou documentaire lié pour l'instant.</Text>
        ) : (
          <GroupesExternes groupes={groupes} onOuvrir={onOuvrir} />
        )
      ) : natives.length === 0 ? (
        <Text style={styles.vide}>Aucune publication sur cette œuvre pour l'instant.</Text>
      ) : (
        <View style={styles.natif}>
          <GrillePublications publications={natives} onOuvrir={onOuvrirPublications} />
          <Text style={styles.mentionDemo}>Aperçu : ces publications et ces personnes sont fictives.</Text>
        </View>
      )}
    </View>
  );
}

function GroupesExternes({ groupes, onOuvrir }: { groupes: { cle: string; titre: string; liste: ContenuVeille[] }[]; onOuvrir: (contenu: ContenuVeille) => void }) {
  return (
    <View style={styles.volet}>
      {groupes.map((g) => (
        <View key={g.cle} style={styles.groupe}>
          <Text style={styles.titreGroupe}>{g.titre}</Text>
          {g.liste.map((c) => (
            <AjoutListItem key={c.id} contenu={c} onPress={() => onOuvrir(c)} />
          ))}
        </View>
      ))}
    </View>
  );
}

// ───────────────────────────── Boutique ─────────────────────────────

/** Le volet « Boutique » : l'invitation à prolonger l'expérience, qui ouvre la boutique sur cette œuvre. */
export function BoutiqueVolet({ artwork, onOuvrir }: { artwork: Artwork; onOuvrir: () => void }) {
  const nom = artwork.artiste.split(' ').slice(-1)[0];
  return <InvitationBoutique description={`Livres, affiches, objets… une sélection inspirée par cette œuvre et l'univers de ${nom}.`} onOuvrir={onOuvrir} />;
}

/** L'encart qui invite à ouvrir la boutique, commun aux fiches des œuvres et des mouvements. */
export function InvitationBoutique({ description, onOuvrir }: { description: string; onOuvrir: () => void }) {
  return (
    <View style={styles.volet}>
      <View style={styles.promo}>
        <Ionicons name="bag-outline" size={20} color={colors.accent} />
        <View style={styles.promoTextes}>
          <Text style={styles.promoTitre}>Prolonger l'expérience</Text>
          <Text style={styles.promoDescription}>{description}</Text>
        </View>
      </View>
      <Pressable style={styles.promoBouton} onPress={onOuvrir} accessibilityRole="button">
        <Text style={styles.promoBoutonTexte}>Découvrir la sélection</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  volet: { paddingHorizontal: MARGE, paddingTop: 8 },
  vide: { paddingHorizontal: MARGE, paddingTop: 16, fontFamily: fonts.ui, fontSize: 15, lineHeight: 22, color: colors.textSecondary },
  natif: { marginTop: 2 },
  mentionDemo: { paddingHorizontal: MARGE, paddingTop: 12, fontFamily: fonts.ui, fontSize: 13, color: colors.textSecondary },
  groupe: { marginTop: 18 },
  groupeLiees: { marginTop: 10 },
  titreGroupe: { marginBottom: 10, fontFamily: fonts.display, fontSize: 21, color: colors.textPrimary },
  promo: { flexDirection: 'row', gap: 10, marginTop: 14, padding: 14, borderRadius: 14, backgroundColor: colors.accentSoft },
  promoTextes: { flex: 1 },
  promoTitre: { marginBottom: 4, fontFamily: fonts.uiSemiBold, fontSize: 14, color: colors.textPrimary },
  promoDescription: { fontFamily: fonts.ui, fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  promoBouton: { marginTop: 10, paddingVertical: 14, borderRadius: 12, alignItems: 'center', backgroundColor: colors.accent },
  promoBoutonTexte: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: '#FFFFFF' },
});
