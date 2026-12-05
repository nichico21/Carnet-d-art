import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { initiales, miniature } from '../../oeuvres/liens';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';

/** Un petit cercle avec la photo ; sans photo (ou si elle ne charge pas), les initiales du nom. */
export function Avatar({ uri, nom, taille = 44 }: { uri?: string; nom: string; taille?: number }) {
  const [echec, setEchec] = useState(false);
  const source = miniature(uri, Math.round(taille * 3));
  const rond = { width: taille, height: taille, borderRadius: taille / 2 };
  return (
    <View style={[styles.rond, rond]}>
      {source && !echec ? (
        <Image source={{ uri: source }} style={rond} contentFit="cover" cachePolicy="memory-disk" onError={() => setEchec(true)} />
      ) : (
        <Text style={[styles.initiales, { fontSize: Math.round(taille * 0.36) }]}>{initiales(nom)}</Text>
      )}
    </View>
  );
}

/** Une ligne cliquable : le cercle à gauche, le nom et un détail à côté, une flèche à droite. */
export function LigneIdentite({ uri, nom, detail, onPress, libelle }: { uri?: string; nom: string; detail?: string; onPress: () => void; libelle: string }) {
  return (
    <Pressable onPress={onPress} style={styles.ligne} accessibilityRole="button" accessibilityLabel={libelle}>
      <Avatar uri={uri} nom={nom} />
      <View style={styles.textes}>
        <Text style={styles.nom} numberOfLines={2}>
          {nom}
        </Text>
        {detail ? (
          <Text style={styles.detail} numberOfLines={1}>
            {detail}
          </Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rond: { backgroundColor: colors.stone, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  initiales: { fontFamily: fonts.uiSemiBold, color: colors.textSecondary },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  textes: { flex: 1 },
  nom: { fontFamily: fonts.uiSemiBold, fontSize: 15, lineHeight: 20, color: colors.textPrimary },
  detail: { marginTop: 1, fontFamily: fonts.ui, fontSize: 13, color: colors.textSecondary },
});
