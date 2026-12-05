import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Artwork } from '../../types/artwork';
import { CleSection, sectionsAPropos } from '../../oeuvres/liens';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';

/**
  * Le volet « À propos » : cinq barres (Description, Contexte, Le saviez-vous ?, Pourquoi ça compte, Sources), qui s'ouvrent vers
 * le bas au toucher. Elles sont toujours là, même sans contenu ; la Description est ouverte au départ si elle est rédigée.
 */
export function APropos({ artwork }: { artwork: Artwork }) {
  const sections = sectionsAPropos(artwork);
  const [ouvertes, setOuvertes] = useState<ReadonlySet<CleSection>>(() => new Set<CleSection>(sections.some((s) => s.cle === 'description' && s.paragraphes.length > 0) ? ['description'] : []));

  const basculer = (cle: CleSection) =>
    setOuvertes((avant) => {
      const suite = new Set(avant);
      if (suite.has(cle)) suite.delete(cle);
      else suite.add(cle);
      return suite;
    });

  return (
    <View style={styles.liste}>
      {sections.map((s) => {
        const ouverte = ouvertes.has(s.cle);
        return (
          <View key={s.cle} style={styles.bloc}>
            <Pressable onPress={() => basculer(s.cle)} style={styles.barre} accessibilityRole="button" accessibilityState={{ expanded: ouverte }}>
              <Text style={styles.titre}>{s.titre}</Text>
              <Ionicons name="chevron-down" size={20} color={colors.textSecondary} style={ouverte ? styles.ouverte : undefined} />
            </Pressable>
            {ouverte ? (
                            <View style={styles.contenu}>
                {s.paragraphes.length === 0 && s.sources.length === 0 ? <Text style={styles.vide}>Pas encore de contenu pour cette rubrique.</Text> : null}
                {s.paragraphes.map((p, i) => (
                  <Text key={i} style={styles.paragraphe}>
                    {p}
                  </Text>
                ))}
                {s.sources.map((src, i) =>
                  src.url ? (
                    <Pressable key={i} onPress={() => Linking.openURL(src.url as string).catch(() => {})} style={styles.source} accessibilityRole="link">
                      <Ionicons name="link-outline" size={16} color={colors.accent} />
                      <Text style={styles.sourceLien}>{src.titre}</Text>
                    </Pressable>
                  ) : (
                    <View key={i} style={styles.source}>
                      <Ionicons name="document-text-outline" size={16} color={colors.textSecondary} />
                      <Text style={styles.sourceTexte}>{src.titre}</Text>
                    </View>
                  ),
                )}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  liste: { paddingHorizontal: 20 },
  bloc: { borderBottomWidth: 1, borderBottomColor: colors.border },
  barre: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56 },
  titre: { fontFamily: fonts.display, fontSize: 21, color: colors.textPrimary },
  ouverte: { transform: [{ rotate: '180deg' }] },
  contenu: { paddingBottom: 18, gap: 12 },
  paragraphe: { fontFamily: fonts.ui, fontSize: 15, lineHeight: 23, color: colors.textPrimary },
  source: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  sourceLien: { flex: 1, fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, color: colors.accent, textDecorationLine: 'underline' },
  sourceTexte: { flex: 1, fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
    vide: { fontFamily: fonts.ui, fontSize: 15, lineHeight: 22, color: colors.textSecondary },
});
