import React, { useState } from 'react';
import { Pressable, StatusBar, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { rectangle } from '../../profil/couverture';
import { useCouvertureAffichee } from '../../store/couvertureStore';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { CouvertureEditeur } from './CouvertureEditeur';
import { HAUTEUR_COUVERTURE } from './EnteteProfil';

/** Dans la fenêtre de modification du profil : un aperçu du bandeau et le bouton pour changer son image. */
export function CouvertureChamp() {
  const [editeur, setEditeur] = useState(false);
  const affichee = useCouvertureAffichee();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const haut = Math.max(insets.top, StatusBar.currentHeight ?? 0);
  const largeur = width - 40;
  // l'aperçu a les mêmes proportions que le bandeau du profil
  const cadre = { largeur, hauteur: Math.round((largeur * (haut + HAUTEUR_COUVERTURE)) / width) };
  const rect = affichee ? rectangle(affichee, cadre, affichee) : null;

  return (
    <View style={styles.champ}>
      <Text style={styles.libelle}>Image de couverture</Text>
      <Pressable onPress={() => setEditeur(true)} style={[styles.apercu, { width: cadre.largeur, height: cadre.hauteur }]} accessibilityRole="button" accessibilityLabel="Modifier l'image de couverture">
        {affichee && rect ? (
          <Image source={{ uri: affichee.uri }} style={{ position: 'absolute', left: rect.left, top: rect.top, width: rect.largeur, height: rect.hauteur }} contentFit="fill" cachePolicy="memory-disk" />
        ) : (
          <Text style={styles.parDefaut}>Par défaut : la dernière œuvre ajoutée à ton Carnet</Text>
        )}
        <View style={styles.crayon}>
          <Ionicons name="create-outline" size={18} color="#FFFFFF" />
        </View>
      </Pressable>
      <Pressable onPress={() => setEditeur(true)} style={styles.bouton} accessibilityRole="button">
        <Ionicons name="image-outline" size={18} color={colors.textPrimary} />
        <Text style={styles.boutonTexte}>{affichee ? "Changer ou replacer l'image" : 'Choisir une image'}</Text>
      </Pressable>
      <CouvertureEditeur visible={editeur} onFermer={() => setEditeur(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  champ: { marginTop: 22 },
  libelle: { fontFamily: fonts.uiMedium, fontSize: 13, color: colors.textSecondary },
  apercu: { marginTop: 8, borderRadius: 14, overflow: 'hidden', backgroundColor: '#2A1F24', alignItems: 'center', justifyContent: 'center' },
  parDefaut: { paddingHorizontal: 20, textAlign: 'center', fontFamily: fonts.ui, fontSize: 13, color: 'rgba(255,255,255,0.75)' },
  crayon: { position: 'absolute', top: 8, right: 8, width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' },
  bouton: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8, marginTop: 10, paddingHorizontal: 14, height: 40, borderRadius: 20, backgroundColor: colors.stone },
  boutonTexte: { fontFamily: fonts.uiMedium, fontSize: 14, color: colors.textPrimary },
});
