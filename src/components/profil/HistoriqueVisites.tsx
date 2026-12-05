import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { formaterDate } from '../../store/contributionsCore';
import { uriPhoto } from '../../visites/photos';
import { Visite, illustrationVisite, trierVisites } from '../../visites/visites';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';

const HAUTEUR_BANDEAU = 132;

/**
 * L'historique des visites : une carte par visite, avec le bandeau de l'exposition
 * (ou l'illustration du musée), le titre, puis la date et le musée.
 */
export function HistoriqueVisites({ visites, onOuvrir, onNouvelle }: { visites: readonly Visite[]; onOuvrir: (idVisite: string) => void; onNouvelle: () => void }) {
  const liste = trierVisites(visites);
  return (
    <View style={styles.conteneur}>
      <Pressable style={styles.nouvelle} onPress={onNouvelle} accessibilityRole="button" accessibilityLabel="Commencer une nouvelle visite">
        <Ionicons name="add-circle-outline" size={22} color={colors.accent} />
        <Text style={styles.nouvelleTexte}>Nouvelle visite hors exposition</Text>
      </Pressable>

      {liste.length === 0 ? <Text style={styles.vide}>Tes visites apparaîtront ici : commence-en une depuis la fiche d'une exposition, ou avec le bouton ci-dessus.</Text> : null}

      {liste.map((v) => {
        // l'illustration de l'exposition ou du musée ; à défaut, la première photo de la visite
        const illustration = illustrationVisite(v);
        const source = illustration ? (illustration.type === 'image' ? illustration.url : uriPhoto(illustration.fichier)) : undefined;
        const detail = [formaterDate(v.date), v.lieu].filter(Boolean).join(' · ');
        return (
          <Pressable key={v.id} style={styles.carte} onPress={() => onOuvrir(v.id)} accessibilityRole="button" accessibilityLabel={`Ouvrir la visite : ${v.titre}`}>
            <View style={styles.bandeau}>
              {source ? <Image source={{ uri: source }} style={styles.image} contentFit="cover" cachePolicy="memory-disk" /> : <Ionicons name="walk-outline" size={34} color={colors.textSecondary} />}
              {v.terminee ? null : (
                <View style={styles.badge}>
                  <Text style={styles.badgeTexte}>En cours</Text>
                </View>
              )}
            </View>
            <Text style={styles.titre} numberOfLines={2}>
              {v.titre}
            </Text>
            <Text style={styles.detail} numberOfLines={2}>
              {detail}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  conteneur: { paddingHorizontal: 20, gap: 18 },
  nouvelle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.accent, backgroundColor: colors.surface },
  nouvelleTexte: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.accent },
  vide: { fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  carte: { width: '100%' },
  bandeau: { width: '100%', height: HAUTEUR_BANDEAU, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.stone, alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: HAUTEUR_BANDEAU },
  badge: { position: 'absolute', top: 10, left: 10, paddingHorizontal: 10, height: 24, borderRadius: 12, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  badgeTexte: { fontFamily: fonts.uiSemiBold, fontSize: 12, color: '#FFFFFF' },
  titre: { marginTop: 10, fontFamily: fonts.uiSemiBold, fontSize: 17, lineHeight: 22, color: colors.textPrimary },
  detail: { marginTop: 2, fontFamily: fonts.ui, fontSize: 14, color: colors.textSecondary },
});
