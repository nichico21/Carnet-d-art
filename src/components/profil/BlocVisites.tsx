import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { formaterDate } from '../../store/contributionsCore';
import { uriPhoto } from '../../visites/photos';
import { Visite, illustrationVisite, resumeTexte } from '../../visites/visites';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';

const LARGEUR_CARTE = 168;

/** Les visites du profil, en cartes à faire défiler, chacune avec l'illustration de son exposition (ou de son musée, hors exposition). */
export function BlocVisites({ visites, onOuvrir, onNouvelle }: { visites: readonly Visite[]; onOuvrir: (idVisite: string) => void; onNouvelle: () => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} removeClippedSubviews={false} style={styles.rangeeFixe} contentContainerStyle={styles.rangee}>
      <Pressable style={styles.carte} onPress={onNouvelle} accessibilityRole="button" accessibilityLabel="Commencer une nouvelle visite">
        <View style={[styles.image, styles.imageNouvelle]}>
          <Ionicons name="add-circle-outline" size={34} color={colors.accent} />
        </View>
        <Text style={styles.titre}>Nouvelle visite</Text>
        <Text style={styles.detail}>Hors exposition, avec la date</Text>
      </Pressable>
      {visites.map((v) => {
        // l'illustration de l'exposition ou du musée ; à défaut, la première photo de la visite
        const illustration = illustrationVisite(v);
        const source = illustration ? (illustration.type === 'image' ? illustration.url : uriPhoto(illustration.fichier)) : undefined;
        return (
          <Pressable key={v.id} style={styles.carte} onPress={() => onOuvrir(v.id)} accessibilityRole="button" accessibilityLabel={`Ouvrir la visite : ${v.titre}`}>
            <View style={styles.image}>
              {source ? <Image source={{ uri: source }} style={styles.imageRemplie} contentFit="cover" cachePolicy="memory-disk" /> : <Ionicons name="walk-outline" size={30} color={colors.textSecondary} />}
              {v.terminee ? null : (
                <View style={styles.badge}>
                  <Text style={styles.badgeTexte}>En cours</Text>
                </View>
              )}
            </View>
            <Text style={styles.titre} numberOfLines={2}>
              {v.titre}
            </Text>
            <Text style={styles.detail}>{formaterDate(v.date)}</Text>
            <Text style={styles.detail} numberOfLines={1}>
              {resumeTexte(v)}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  rangeeFixe: { flexGrow: 0 },
  rangee: { paddingHorizontal: 20, gap: 12, alignItems: 'flex-start' },
  carte: { width: LARGEUR_CARTE },
  image: { width: LARGEUR_CARTE, height: 116, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.stone, alignItems: 'center', justifyContent: 'center' },
  imageNouvelle: { borderWidth: 1, borderColor: colors.accent, borderStyle: 'dashed', backgroundColor: colors.surface },
  imageRemplie: { width: LARGEUR_CARTE, height: 116 },
  badge: { position: 'absolute', top: 8, left: 8, paddingHorizontal: 8, height: 22, borderRadius: 11, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  badgeTexte: { fontFamily: fonts.uiSemiBold, fontSize: 11, color: '#FFFFFF' },
  titre: { marginTop: 8, fontFamily: fonts.uiSemiBold, fontSize: 15, lineHeight: 20, color: colors.textPrimary },
  detail: { marginTop: 1, fontFamily: fonts.ui, fontSize: 13, color: colors.textSecondary },
});
