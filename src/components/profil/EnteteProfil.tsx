import React from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { monogramme } from '../../artistes/artistes';
import { ProfilVue } from '../../profil/profil';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { RECOUVREMENT_FEUILLE } from '../accueil/BandeauDuJour';
import { rectangle } from '../../profil/couverture';
import { CouvertureAffichee } from '../../store/couvertureStore';

export const TAILLE_AVATAR = 96;
/** Hauteur du bandeau sous la barre d'état du téléphone. */
export const HAUTEUR_COUVERTURE = 190;

const DEGRADE_HAUT = ['rgba(10,8,6,0.55)', 'rgba(10,8,6,0)'] as const;
const DEGRADE_BAS = ['rgba(10,8,6,0)', 'rgba(10,8,6,0.7)'] as const;

interface CouvertureProps {
  vue: ProfilVue;
  /** Hauteur de la barre d'état du téléphone, que le bandeau recouvre. */
  haut: number;
    onModifier: () => void;
  /** L'image de couverture choisie, avec son cadrage ; absente : l'œuvre la plus récente. */
  couverture?: CouvertureAffichee;
}

/** Le bandeau du haut : l'œuvre ajoutée le plus récemment, le nom et la ville, et le bouton pour modifier. */
export function CouvertureProfil({ vue, haut, onModifier, couverture }: CouvertureProps) {
  const { nom, ville } = vue.infos;
  const { width } = useWindowDimensions();
  const rect = couverture ? rectangle(couverture, { largeur: width, hauteur: haut + HAUTEUR_COUVERTURE }, couverture) : null;
  return (
    <View style={[styles.couverture, { height: haut + HAUTEUR_COUVERTURE }]}>
            {couverture && rect ? (
        <Image source={{ uri: couverture.uri }} style={{ position: 'absolute', left: rect.left, top: rect.top, width: rect.largeur, height: rect.hauteur }} contentFit="fill" cachePolicy="memory-disk" />
      ) : vue.couvertureUrl ? (
        <Image source={{ uri: `${vue.couvertureUrl}?width=900` }} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} cachePolicy="memory-disk" />
      ) : null}
      <LinearGradient colors={DEGRADE_HAUT} style={styles.degradeHaut} pointerEvents="none" />
      <LinearGradient colors={DEGRADE_BAS} style={styles.degradeBas} pointerEvents="none" />

      <Pressable onPress={onModifier} hitSlop={8} style={[styles.modifier, { top: haut + 10 }]} accessibilityRole="button" accessibilityLabel="Modifier mon profil">
        <Ionicons name="create-outline" size={20} color="#FFFFFF" />
      </Pressable>

      <View style={styles.identite} pointerEvents="none">
        <Text style={[styles.nom, nom ? null : styles.nomVide]} numberOfLines={1}>
          {nom || 'Mon profil'}
        </Text>
        {ville ? (
          <View style={styles.villeLigne}>
            <Ionicons name="location-outline" size={14} color="rgba(255,255,255,0.9)" />
            <Text style={styles.ville} numberOfLines={1}>
              {ville}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

interface IdentiteProps {
  vue: ProfilVue;
  onModifier: () => void;
}

/** Le haut de la feuille : la photo (à cheval sur le bandeau), les quatre chiffres et la présentation. */
export function IdentiteProfil({ vue, onModifier }: IdentiteProps) {
  const { nom, bio } = vue.infos;
  const initiales = nom ? monogramme(nom) : '';
  const chiffres: Array<{ valeur: number; libelle: string }> = [
    { valeur: vue.stats.oeuvres, libelle: vue.stats.oeuvres > 1 ? 'œuvres' : 'œuvre' },
    { valeur: vue.stats.expositions, libelle: vue.stats.expositions > 1 ? 'expositions' : 'exposition' },
    { valeur: vue.stats.artistes, libelle: vue.stats.artistes > 1 ? 'artistes' : 'artiste' },
    { valeur: vue.stats.villes, libelle: vue.stats.villes > 1 ? 'villes' : 'ville' },
  ];

  return (
    <View>
      <View style={styles.avatar}>
        {vue.photo ? (
          <Image source={{ uri: vue.photo }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" />
        ) : (
          <View style={styles.avatarVide}>
            {initiales ? <Text style={styles.initiales}>{initiales}</Text> : <Ionicons name="person" size={40} color={colors.textSecondary} />}
          </View>
        )}
      </View>

      <View style={styles.stats}>
        {chiffres.map((c, i) => (
          <View key={c.libelle} style={[styles.stat, i > 0 ? styles.statSepare : null]}>
            <Text style={styles.statValeur}>{c.valeur}</Text>
            <Text style={styles.statLibelle}>{c.libelle}</Text>
          </View>
        ))}
      </View>

      {bio ? (
        <Text style={styles.bio}>{bio}</Text>
      ) : (
        <Pressable onPress={onModifier}>
          <Text style={[styles.bio, styles.bioVide]}>Présente-toi en quelques mots</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  couverture: { backgroundColor: '#2A1F24' },
  degradeHaut: { position: 'absolute', top: 0, left: 0, right: 0, height: 140 },
  degradeBas: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 120 },
  modifier: { position: 'absolute', right: 16, width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  identite: { position: 'absolute', left: 20 + TAILLE_AVATAR + 16, right: 20, bottom: RECOUVREMENT_FEUILLE + 14 },
  nom: { fontFamily: fonts.display, fontSize: 30, lineHeight: 34, color: '#FFFFFF' },
  nomVide: { color: 'rgba(255,255,255,0.7)' },
  villeLigne: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  ville: { flex: 1, fontFamily: fonts.ui, fontSize: 14, color: 'rgba(255,255,255,0.9)' },

  avatar: { position: 'absolute', top: -TAILLE_AVATAR / 2 - 14, left: 20, width: TAILLE_AVATAR, height: TAILLE_AVATAR, borderRadius: TAILLE_AVATAR / 2, overflow: 'hidden', borderWidth: 4, borderColor: colors.background, backgroundColor: colors.stone },
  avatarVide: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.stone },
  initiales: { fontFamily: fonts.display, fontSize: 34, color: colors.textSecondary },

  stats: { flexDirection: 'row', marginTop: TAILLE_AVATAR / 2 + 6, marginHorizontal: 20 },
  stat: { flex: 1, alignItems: 'center', paddingVertical: 4 },
  statSepare: { borderLeftWidth: 1, borderLeftColor: colors.border },
  statValeur: { fontFamily: fonts.display, fontSize: 26, lineHeight: 30, color: colors.textPrimary },
  statLibelle: { marginTop: 2, fontFamily: fonts.ui, fontSize: 12, color: colors.textSecondary },
  bio: { marginHorizontal: 20, marginTop: 14, fontFamily: fonts.ui, fontSize: 15, lineHeight: 22, color: colors.textPrimary },
  bioVide: { color: colors.textSecondary, fontStyle: 'italic' },
});
