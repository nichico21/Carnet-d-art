import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { JeuDef } from '../../types/jeux';
import { Artwork } from '../../types/artwork';
import { fonts } from '../../theme/typography';

const FOND = '#171513';
const ACCENT_CLAIR = '#E58AA3';
const DEGRADE = ['rgba(10,8,6,0.1)', 'rgba(10,8,6,0.55)', 'rgba(10,8,6,0.92)'] as const;
const POINTS = [0, 0.45, 1] as const;
const HAUT_BOUTON = 36;
const HAUT_TIRET = 3;
const BAS_TIRETS = 18;

interface Props {
  jeux: readonly JeuDef[];
  /** Le tableau servant d'illustration à chaque jeu (par identifiant du jeu). */
  couvertures: Readonly<Record<string, Artwork | undefined>>;
  onJouer: (jeu: JeuDef) => void;
}

/**
 * Panneaux plein écran que l'on balaie, comme le bandeau de l'accueil : le nom du jeu, une mini description et « Jouer ».
 * Des tirets indiquent la position.
 */
export function BandeauJeux({ jeux, couvertures, onJouer }: Props) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const hauteur = Math.round(width * 1.0);

  return (
    <View style={{ height: hauteur }}>
      <FlatList
        data={jeux}
        keyExtractor={(j: JeuDef) => j.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        getItemLayout={(_d: unknown, i: number) => ({ length: width, offset: width * i, index: i })}
        onMomentumScrollEnd={(e: { nativeEvent: { contentOffset: { x: number } } }) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item }: { item: JeuDef }) => (
          <Panneau jeu={item} cover={couvertures[item.id]} largeur={width} hauteur={hauteur} onJouer={onJouer} />
        )}
      />
      {jeux.length > 1 ? (
        <View style={styles.tirets} pointerEvents="none">
          {jeux.map((j, i) => (
            <View key={j.id} style={[styles.tiret, i === index ? styles.tiretActif : null]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Panneau({ jeu, cover, largeur, hauteur, onJouer }: { jeu: JeuDef; cover?: Artwork; largeur: number; hauteur: number; onJouer: (j: JeuDef) => void }) {
  const uri = cover?.imageUrl ? `${cover.imageUrl}?width=1100` : undefined;
  return (
    <Pressable
      disabled={!jeu.disponible}
      onPress={() => onJouer(jeu)}
      style={[styles.panneau, { width: largeur, height: hauteur }]}
      accessibilityRole="button"
      accessibilityLabel={jeu.disponible ? `Jouer à ${jeu.titre}` : `${jeu.titre}, bientôt disponible`}
    >
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} cachePolicy="memory-disk" /> : null}
      <LinearGradient colors={DEGRADE} locations={POINTS} style={styles.degrade} pointerEvents="none" />
             <View style={styles.textes}>
        <Text style={styles.titre} numberOfLines={2}>
          {jeu.titre}
        </Text>
        <Text style={styles.description} numberOfLines={3}>
          {jeu.description}
        </Text>
      </View>
      {jeu.disponible ? (
        <View style={styles.bouton}>
          <Text style={styles.boutonTexte}>Jouer</Text>
          <Ionicons name="arrow-forward" size={14} color={FOND} />
        </View>
      ) : (
        <View style={[styles.bouton, styles.boutonBientot]}>
          <Text style={[styles.boutonTexte, { color: '#FFFFFF' }]}>Bientôt</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panneau: { backgroundColor: FOND, justifyContent: 'flex-end' },
  degrade: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },
  textes: { paddingHorizontal: 20, paddingBottom: BAS_TIRETS + (HAUT_TIRET + HAUT_BOUTON) / 2 + 16 + HAUT_BOUTON / 2 },
  etiquetteLigne: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  etiquette: { fontFamily: fonts.uiSemiBold, fontSize: 12, letterSpacing: 1.6, color: ACCENT_CLAIR },
  titre: { marginTop: 8, fontFamily: fonts.display, fontSize: 32, lineHeight: 35, color: '#FFFFFF' },
  description: { marginTop: 10, maxWidth: '88%', fontFamily: fonts.ui, fontSize: 15, lineHeight: 22, color: 'rgba(255,255,255,0.88)' },
  bouton: { position: 'absolute', right: 20, bottom: BAS_TIRETS, flexDirection: 'row', alignItems: 'center', gap: 6, height: HAUT_BOUTON, paddingHorizontal: 15, borderRadius: HAUT_BOUTON / 2, backgroundColor: '#FFFFFF' },
  boutonBientot: { backgroundColor: 'rgba(255,255,255,0.18)' },
  boutonTexte: { fontFamily: fonts.uiSemiBold, fontSize: 13, color: FOND },
  tirets: { position: 'absolute', left: 20, bottom: BAS_TIRETS, flexDirection: 'row', gap: 6 },
  tiret: { width: 22, height: HAUT_TIRET, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)' },
  tiretActif: { backgroundColor: '#FFFFFF' },
});
