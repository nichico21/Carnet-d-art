import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Artwork } from '../../types/artwork';
import { fonts } from '../../theme/typography';

const ACCENT_CLAIR = '#E58AA3';
const DEGRADE_HAUT = ['rgba(10,8,6,0.55)', 'rgba(10,8,6,0)'] as const;
const DEGRADE_BAS = ['rgba(10,8,6,0)', 'rgba(10,8,6,0.55)', 'rgba(10,8,6,0.92)'] as const;
const POINTS_BAS = [0, 0.5, 1] as const;

/** Hauteur du bas du bandeau recouverte par la feuille arrondie qui remonte dessus. */
export const RECOUVREMENT_FEUILLE = 28;

interface Props {
  oeuvres: readonly Artwork[];
  /** Petit texte sous le titre, par identifiant d'œuvre (absent : rien n'est affiché). */
  textes: Readonly<Record<string, string>>;
  /** Hauteur de la barre d'état du téléphone, que le bandeau recouvre. */
  haut: number;
  /** Hauteur totale du bandeau, barre d'état comprise. */
  hauteur: number;
  onOuvrir: (oeuvre: Artwork) => void;
}

/**
 * Bandeau plein écran « L'œuvre du jour » : l'image de l'œuvre à fond perdu, le nom de l'application et la cloche
 * en haut, le titre et le texte en bas, des tirets pour passer d'une œuvre à l'autre en balayant.
 */
export function HeroOeuvreDuJour({ oeuvres, textes, haut, hauteur, onOuvrir }: Props) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);

  return (
    <View style={{ height: hauteur }}>
      <FlatList
        data={oeuvres}
        keyExtractor={(o: Artwork) => o.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        getItemLayout={(_donnees: unknown, i: number) => ({ length: width, offset: width * i, index: i })}
        onMomentumScrollEnd={(e: { nativeEvent: { contentOffset: { x: number } } }) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item }: { item: Artwork }) => (
          <Diapositive oeuvre={item} texte={textes[item.id]} largeur={width} hauteur={hauteur} onOuvrir={onOuvrir} />
        )}
      />

      <View style={[styles.barre, { paddingTop: haut + 14 }]} pointerEvents="box-none">
        <Text style={styles.marque}>CARNET D'ART</Text>
        <Ionicons name="notifications-outline" size={24} color="#FFFFFF" />
      </View>

      {oeuvres.length > 1 ? (
        <View style={styles.tirets} pointerEvents="none">
          {oeuvres.map((o, i) => (
            <View key={o.id} style={[styles.tiret, i === index ? styles.tiretActif : null]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Diapositive({ oeuvre, texte, largeur, hauteur, onOuvrir }: { oeuvre: Artwork; texte?: string; largeur: number; hauteur: number; onOuvrir: (o: Artwork) => void }) {
  const uri = oeuvre.imageUrl ? `${oeuvre.imageUrl}?width=1100` : undefined;
  const sousTitre = `${oeuvre.artiste}${oeuvre.annee ? `, ${oeuvre.annee}` : ''}`;

  return (
    <Pressable onPress={() => onOuvrir(oeuvre)} style={[styles.diapositive, { width: largeur, height: hauteur }]} accessibilityRole="button" accessibilityLabel={`Découvrir l'œuvre : ${oeuvre.titre}`}>
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} cachePolicy="memory-disk" /> : null}
      <LinearGradient colors={DEGRADE_HAUT} style={styles.degradeHaut} pointerEvents="none" />
      <LinearGradient colors={DEGRADE_BAS} locations={POINTS_BAS} style={styles.degradeBas} pointerEvents="none" />

      <View style={styles.textes}>
        <View style={styles.etiquetteLigne}>
          <Ionicons name="sparkles" size={13} color={ACCENT_CLAIR} />
          <Text style={styles.etiquette}>L'ŒUVRE DU JOUR</Text>
        </View>
        <Text style={styles.titre} numberOfLines={3}>
          {oeuvre.titre}
        </Text>
        <Text style={styles.sousTitre} numberOfLines={2}>
          {sousTitre}
        </Text>
        {texte ? (
          <Text style={styles.texte} numberOfLines={3}>
            {texte}
          </Text>
        ) : null}
        <View style={styles.bouton}>
          <Text style={styles.boutonTexte}>Découvrir l'œuvre</Text>
          <Ionicons name="arrow-forward" size={16} color="#171513" />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  diapositive: { backgroundColor: '#171513', justifyContent: 'flex-end' },
  degradeHaut: { position: 'absolute', top: 0, left: 0, right: 0, height: 150 },
  degradeBas: { position: 'absolute', bottom: 0, left: 0, right: 0, height: '78%' },
  textes: { paddingHorizontal: 20, paddingBottom: RECOUVREMENT_FEUILLE + 34 },
  etiquetteLigne: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  etiquette: { fontFamily: fonts.uiSemiBold, fontSize: 12, letterSpacing: 1.6, color: ACCENT_CLAIR },
  titre: { marginTop: 10, fontFamily: fonts.display, fontSize: 38, lineHeight: 40, color: '#FFFFFF' },
  sousTitre: { marginTop: 6, fontFamily: fonts.displayRegular, fontSize: 20, lineHeight: 24, color: 'rgba(255,255,255,0.92)' },
  texte: { marginTop: 12, maxWidth: '78%', fontFamily: fonts.ui, fontSize: 15, lineHeight: 22, color: 'rgba(255,255,255,0.86)' },
  bouton: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8, marginTop: 18, height: 44, paddingHorizontal: 22, borderRadius: 22, backgroundColor: '#FFFFFF' },
  boutonTexte: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: '#171513' },

  barre: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 },
  marque: { fontFamily: fonts.display, fontSize: 18, letterSpacing: 3.4, color: '#FFFFFF' },

  tirets: { position: 'absolute', left: 20, bottom: RECOUVREMENT_FEUILLE + 12, flexDirection: 'row', gap: 6 },
  tiret: { width: 22, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)' },
  tiretActif: { backgroundColor: '#FFFFFF' },
});
