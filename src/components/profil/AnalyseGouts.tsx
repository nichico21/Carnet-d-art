import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DIMENSIONS, Dimension, LIBELLES_DIMENSION, repartition } from '../../gouts/gouts';
import { Artwork } from '../../types/artwork';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';

/**
 * L'analyse des goûts : des barres horizontales, avec la catégorie écrite dans la barre.
 * Le petit bouton en haut à droite change l'angle (mouvements, artistes, musées, époques, villes).
 */
export function AnalyseGouts({ oeuvres }: { oeuvres: readonly Artwork[] }) {
  const [dimension, setDimension] = useState<Dimension>('artiste');
  const [menu, setMenu] = useState(false);
  const { lignes, total } = useMemo(() => repartition(oeuvres, dimension), [oeuvres, dimension]);

  return (
    <View style={styles.conteneur}>
      <View style={styles.entete}>
        <View style={styles.titres}>
          <Text style={styles.titre}>Mes goûts par {LIBELLES_DIMENSION[dimension].toLowerCase()}</Text>
          <Text style={styles.sousTitre}>{oeuvres.length === 0 ? 'Aucune œuvre enregistrée' : oeuvres.length === 1 ? '1 œuvre enregistrée' : `${oeuvres.length} œuvres enregistrées`}</Text>
        </View>
        <Pressable style={styles.filtre} onPress={() => setMenu((m) => !m)} accessibilityRole="button" accessibilityLabel="Changer l'angle d'analyse">
          <Ionicons name="options-outline" size={20} color={colors.textPrimary} />
        </Pressable>
      </View>

      {menu ? (
        <View style={styles.menu}>
          {DIMENSIONS.map((d) => (
            <Pressable
              key={d}
              style={styles.choix}
              onPress={() => {
                setDimension(d);
                setMenu(false);
              }}
              accessibilityRole="button"
            >
              <Text style={[styles.choixTexte, d === dimension && styles.choixActif]}>{LIBELLES_DIMENSION[d]}</Text>
              {d === dimension ? <Ionicons name="checkmark" size={18} color={colors.accent} /> : null}
            </Pressable>
          ))}
        </View>
      ) : null}

      {oeuvres.length === 0 ? (
        <Text style={styles.vide}>Enregistre des œuvres dans ton carnet pour voir apparaître l'analyse de tes goûts.</Text>
      ) : lignes.length === 0 ? (
        <Text style={styles.vide}>Cette information n'est pas renseignée pour tes œuvres.</Text>
      ) : (
        <View style={styles.barres}>
          {lignes.map((l) => (
            <View key={l.libelle} style={styles.piste} accessibilityLabel={`${l.libelle} : ${l.nombre} sur ${total}`}>
              <View style={[styles.remplissage, { width: `${Math.max(l.part * 100, 6)}%` }]} />
              <View style={styles.contenuBarre}>
                <Text style={styles.libelle} numberOfLines={1}>
                  {l.libelle}
                </Text>
                <Text style={styles.nombre}>{l.nombre}</Text>
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  conteneur: { paddingHorizontal: 20 },
  entete: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  titres: { flex: 1 },
  titre: { fontFamily: fonts.uiSemiBold, fontSize: 17, color: colors.textPrimary },
  sousTitre: { marginTop: 2, fontFamily: fonts.ui, fontSize: 13, color: colors.textSecondary },
  filtre: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  menu: { alignSelf: 'flex-end', marginTop: 8, minWidth: 180, borderRadius: 14, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, paddingVertical: 4 },
  choix: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: 42 },
  choixTexte: { fontFamily: fonts.ui, fontSize: 15, color: colors.textPrimary },
  choixActif: { fontFamily: fonts.uiSemiBold, color: colors.accent },
  vide: { marginTop: 14, fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  barres: { marginTop: 14, gap: 8 },
    piste: { height: 38, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, justifyContent: 'center' },
  remplissage: { position: 'absolute', top: 0, bottom: 0, left: 0, backgroundColor: colors.accent, opacity: 0.3 },
  contenuBarre: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, gap: 10 },
  libelle: { flex: 1, fontFamily: fonts.uiSemiBold, fontSize: 14, color: colors.textPrimary },
  nombre: { fontFamily: fonts.uiSemiBold, fontSize: 14, color: colors.textPrimary },
});
