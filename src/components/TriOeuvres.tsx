import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { formaterNombre } from '../musees/musees';
import { AFFICHAGES, AffichageOeuvres, LIBELLES_AFFICHAGE } from '../oeuvres/affichage';
import { LIBELLES_ORDRE, LIBELLES_ORDRE_COURTS, OrdreOeuvres } from '../oeuvres/tri';
import { colors } from '../theme/colors';
import { fonts } from '../theme/typography';

/** Ce qu'une liste affiche dans sa ligne de décompte, et les ordres qu'elle propose (le premier est l'ordre par défaut). */
export interface TextesListe<O extends string> {
  singulier: string;
  pluriel: string;
  trier: string;
  rechercher: string;
  ordres: { valeur: O; libelle: string; court: string }[];
}

const ordresOeuvres = (courts: Record<OrdreOeuvres, string>) =>
  (['aleatoire', 'ancien', 'recent'] as const).map((o) => ({ valeur: o, libelle: LIBELLES_ORDRE[o], court: courts[o] }));

const TEXTES: Record<'oeuvres' | 'artistes', TextesListe<OrdreOeuvres>> = {
  oeuvres: {
    singulier: 'œuvre',
    pluriel: 'œuvres',
    trier: 'Trier les œuvres',
    rechercher: 'Rechercher une œuvre ou un artiste',
    ordres: ordresOeuvres(LIBELLES_ORDRE_COURTS),
  },
  artistes: {
    singulier: 'artiste',
    pluriel: 'artistes',
    trier: 'Trier les artistes',
    rechercher: 'Rechercher un artiste',
    ordres: ordresOeuvres({ aleatoire: 'Aléatoire', ancien: "Anciens d'abord", recent: "Récents d'abord" }),
  },
};

type IconeAffichage = React.ComponentProps<typeof MaterialIcons>['name'];
const ICONES_AFFICHAGE: Record<AffichageOeuvres, IconeAffichage> = {
  grille: 'view-comfy',
  mosaique: 'dashboard',
  flux: 'view-day',
};

interface Props<O extends string> {
  /** Nombre d'éléments affichés, rappelé à gauche de l'icône. */
  nombre: number;
  textes: TextesListe<O>;
  ordre: O;
  onChange: (ordre: O) => void;
  /** Si elle est donnée, une loupe (dans un rond comme celui du tri) s'ajoute à côté : elle ouvre ou ferme la recherche par nom. */
  onRecherche?: () => void;
  rechercheActive?: boolean;
  /** Si les deux sont donnés, un bouton s'ajoute à côté de la loupe : il montre l'affichage en cours et permet d'en changer. */
  affichage?: AffichageOeuvres;
  onAffichage?: (affichage: AffichageOeuvres) => void;
}

/**
 * Ligne « 1 057 œuvres » avec, à droite, l'icône de tri (trois traits de longueur décroissante).
 * Un tri chronologique actif colore l'icône et affiche son nom à côté. L'icône ouvre une fenêtre
 * qui monte du bas pour choisir l'ordre.
 */
export function BarreListe<O extends string>({ nombre, textes, ordre, onChange, onRecherche, rechercheActive, affichage, onAffichage }: Props<O>) {
  const [ouvert, setOuvert] = useState(false);
  const [affichageOuvert, setAffichageOuvert] = useState(false);
  const actif = ordre !== textes.ordres[0].valeur;

  return (
    <View style={styles.ligne}>
      <Text style={styles.compte}>
        {formaterNombre(nombre)} {nombre > 1 ? textes.pluriel : textes.singulier}
      </Text>

      <View style={styles.droite}>
        {onRecherche ? (
          <Pressable onPress={onRecherche} hitSlop={8} accessibilityRole="button" accessibilityLabel={textes.rechercher}>
            <View style={[styles.icone, rechercheActive ? styles.iconeActive : null]}>
              <Ionicons name="search" size={19} color={rechercheActive ? colors.surface : colors.textPrimary} />
            </View>
          </Pressable>
        ) : null}
        {affichage && onAffichage ? (
          <Pressable
            onPress={() => setAffichageOuvert(true)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Changer l'affichage (${LIBELLES_AFFICHAGE[affichage]})`}
          >
            <View style={styles.icone}>
              <MaterialIcons name={ICONES_AFFICHAGE[affichage]} size={20} color={colors.textPrimary} />
            </View>
          </Pressable>
        ) : null}
        <Pressable
          onPress={() => setOuvert(true)}
          hitSlop={8}
          style={styles.declencheur}
          accessibilityRole="button"
          accessibilityLabel={textes.trier}
        >
          {actif ? <Text style={styles.ordreActif}>{textes.ordres.find((o) => o.valeur === ordre)?.court}</Text> : null}
          <View style={[styles.icone, actif ? styles.iconeActive : null]}>
            <MaterialIcons name="filter-list" size={22} color={actif ? colors.surface : colors.textPrimary} />
          </View>
        </Pressable>
      </View>

      <FeuilleChoix
        visible={ouvert}
        titre={textes.trier}
        choix={textes.ordres}
        actuel={ordre}
        onChoisir={onChange}
        onFermer={() => setOuvert(false)}
      />
      {affichage && onAffichage ? (
        <FeuilleChoix
          visible={affichageOuvert}
          titre="Affichage"
          choix={AFFICHAGES.map((a) => ({ valeur: a, libelle: LIBELLES_AFFICHAGE[a], icone: ICONES_AFFICHAGE[a] }))}
          actuel={affichage}
          onChoisir={onAffichage}
          onFermer={() => setAffichageOuvert(false)}
        />
      ) : null}
    </View>
  );
}

/** La ligne de décompte des œuvres (ou des artistes), avec leurs trois ordres. */
export function TriOeuvres({ contenu = 'oeuvres', ...props }: Omit<Props<OrdreOeuvres>, 'textes'> & { contenu?: 'oeuvres' | 'artistes' }) {
  return <BarreListe textes={TEXTES[contenu]} {...props} />;
}

/** La fenêtre qui monte du bas pour choisir une valeur dans une courte liste. */
function FeuilleChoix<T extends string>({
  visible,
  titre,
  choix,
  actuel,
  onChoisir,
  onFermer,
}: {
  visible: boolean;
  titre: string;
  choix: { valeur: T; libelle: string; icone?: IconeAffichage }[];
  actuel: T;
  onChoisir: (valeur: T) => void;
  onFermer: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onFermer}>
      <View style={styles.voile}>
        <Pressable style={styles.voileFond} onPress={onFermer} />
        <View style={styles.feuille}>
          <View style={styles.entete}>
            <Text style={styles.titre}>{titre}</Text>
            <Pressable onPress={onFermer} hitSlop={8} accessibilityRole="button" accessibilityLabel="Fermer">
              <Ionicons name="close" size={22} color={colors.textPrimary} />
            </Pressable>
          </View>
          {choix.map(({ valeur, libelle, icone }) => (
            <Pressable
              key={valeur}
              style={styles.choix}
              onPress={() => {
                onChoisir(valeur);
                onFermer();
              }}
            >
              {icone ? <MaterialIcons name={icone} size={20} color={valeur === actuel ? colors.accent : colors.textSecondary} /> : null}
              <Text style={[styles.choixTexte, valeur === actuel ? styles.choixTexteActif : null]}>{libelle}</Text>
              {valeur === actuel ? <Ionicons name="checkmark" size={18} color={colors.accent} /> : null}
            </Pressable>
          ))}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  ligne: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 10 },
  compte: { fontFamily: fonts.ui, fontSize: 13, color: colors.textSecondary },
  droite: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  declencheur: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ordreActif: { fontFamily: fonts.uiMedium, fontSize: 12.5, color: colors.accent },
  icone: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.stone, alignItems: 'center', justifyContent: 'center' },
  iconeActive: { backgroundColor: colors.accent },

  voile: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(23,21,19,0.45)' },
  voileFond: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  feuille: { paddingBottom: 28, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: colors.surface },
  entete: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 18 },
  titre: { fontFamily: fonts.display, fontSize: 24, color: colors.textPrimary },
  choix: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingVertical: 15, borderTopWidth: 1, borderTopColor: colors.border },
  choixTexte: { flex: 1, fontFamily: fonts.uiMedium, fontSize: 15, color: colors.textPrimary },
  choixTexteActif: { color: colors.accent },
});
