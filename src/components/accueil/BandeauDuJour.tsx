import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { DiapoBandeau } from '../../accueil/bandeau';
import { fonts } from '../../theme/typography';

const ACCENT_CLAIR = '#E58AA3';
const DEGRADE_HAUT = ['rgba(10,8,6,0.55)', 'rgba(10,8,6,0)'] as const;
const DEGRADE_BAS = ['rgba(10,8,6,0)', 'rgba(10,8,6,0.55)', 'rgba(10,8,6,0.92)'] as const;
const POINTS_BAS = [0, 0.5, 1] as const;

/** Hauteur du bas du bandeau recouverte par la feuille arrondie qui remonte dessus. */
export const RECOUVREMENT_FEUILLE = 28;

/** Distance entre le bas du bandeau et la ligne des tirets : le bouton est centré sur cette même ligne. */
const BAS_TIRETS = RECOUVREMENT_FEUILLE + 26;
const HAUT_TIRET = 3;
const HAUT_BOUTON = 36;

interface Props {
  diapos: readonly DiapoBandeau[];
  /** Hauteur de la barre d'état du téléphone, que le bandeau recouvre. */
  haut: number;
  /** Hauteur totale du bandeau, barre d'état comprise. */
  hauteur: number;
  onOuvrir: (diapo: DiapoBandeau) => void;
}

/**
 * Bandeau plein écran : « L'œuvre du jour », « L'artiste du jour » et « Le jeu du jour », que l'on balaie
 * (des tirets indiquent la position). Le nom de l'application et la cloche restent en haut.
 */
export function BandeauDuJour({ diapos, haut, hauteur, onOuvrir }: Props) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);

  return (
    <View style={{ height: hauteur }}>
      <FlatList
        data={diapos}
        keyExtractor={(d: DiapoBandeau) => d.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        getItemLayout={(_donnees: unknown, i: number) => ({ length: width, offset: width * i, index: i })}
        onMomentumScrollEnd={(e: { nativeEvent: { contentOffset: { x: number } } }) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item }: { item: DiapoBandeau }) => <Diapositive diapo={item} largeur={width} hauteur={hauteur} onOuvrir={onOuvrir} />}
      />

      <View style={[styles.barre, { paddingTop: haut + 14 }]} pointerEvents="box-none">
        <Text style={styles.marque}>CARNET D'ART</Text>
        <Ionicons name="notifications-outline" size={24} color="#FFFFFF" />
      </View>

      {diapos.length > 1 ? (
        <View style={styles.tirets} pointerEvents="none">
          {diapos.map((d, i) => (
            <View key={d.id} style={[styles.tiret, i === index ? styles.tiretActif : null]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Diapositive({ diapo, largeur, hauteur, onOuvrir }: { diapo: DiapoBandeau; largeur: number; hauteur: number; onOuvrir: (d: DiapoBandeau) => void }) {
  const uri = diapo.imageUrl ? `${diapo.imageUrl}?width=1100` : undefined;

  return (
    <Pressable onPress={() => onOuvrir(diapo)} style={[styles.diapositive, { width: largeur, height: hauteur }]} accessibilityRole="button" accessibilityLabel={`${diapo.bouton} : ${diapo.titre}`}>
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} cachePolicy="memory-disk" /> : null}
      <LinearGradient colors={DEGRADE_HAUT} style={styles.degradeHaut} pointerEvents="none" />
      <LinearGradient colors={DEGRADE_BAS} locations={POINTS_BAS} style={styles.degradeBas} pointerEvents="none" />

      <View style={styles.textes}>
        <View style={styles.etiquetteLigne}>
          <Ionicons name={diapo.icone} size={13} color={ACCENT_CLAIR} />
          <Text style={styles.etiquette}>{diapo.etiquette}</Text>
        </View>
        <Text style={styles.titre} numberOfLines={3}>
          {diapo.titre}
        </Text>
                        <View style={styles.ligneBas}>
          {diapo.sousTitre ? (
            <Text style={styles.sousTitre} numberOfLines={2}>
              {diapo.sousTitre}
            </Text>
          ) : (
            <View style={styles.espaceur} />
          )}
        </View>
        {diapo.texte ? (
          <Text style={styles.texte} numberOfLines={3}>
            {diapo.texte}
          </Text>
        ) : null}
      </View>

      <View style={styles.bouton}>
        <Text style={styles.boutonTexte}>{diapo.bouton}</Text>
        <Ionicons name="arrow-forward" size={14} color="#171513" />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  diapositive: { backgroundColor: '#171513', justifyContent: 'flex-end' },
  degradeHaut: { position: 'absolute', top: 0, left: 0, right: 0, height: 150 },
  degradeBas: { position: 'absolute', bottom: 0, left: 0, right: 0, height: '78%' },
    textes: { paddingHorizontal: 20, paddingBottom: BAS_TIRETS + (HAUT_TIRET + HAUT_BOUTON) / 2 + 12 },
  etiquetteLigne: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  etiquette: { fontFamily: fonts.uiSemiBold, fontSize: 12, letterSpacing: 1.6, color: ACCENT_CLAIR },
    titre: { marginTop: 8, fontFamily: fonts.display, fontSize: 30, lineHeight: 33, color: '#FFFFFF' },
    ligneBas: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 },
  espaceur: { flex: 1 },
  sousTitre: { flex: 1, fontFamily: fonts.displayRegular, fontSize: 18, lineHeight: 22, color: 'rgba(255,255,255,0.92)' },
  texte: { marginTop: 12, maxWidth: '78%', fontFamily: fonts.ui, fontSize: 15, lineHeight: 22, color: 'rgba(255,255,255,0.86)' },
      bouton: { position: 'absolute', right: 20, bottom: BAS_TIRETS + HAUT_TIRET / 2 - HAUT_BOUTON / 2, flexDirection: 'row', alignItems: 'center', gap: 6, height: HAUT_BOUTON, paddingHorizontal: 15, borderRadius: HAUT_BOUTON / 2, backgroundColor: '#FFFFFF' },
    boutonTexte: { fontFamily: fonts.uiSemiBold, fontSize: 13, color: '#171513' },

  barre: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 },
  marque: { fontFamily: fonts.display, fontSize: 18, letterSpacing: 3.4, color: '#FFFFFF' },

  tirets: { position: 'absolute', left: 20, bottom: RECOUVREMENT_FEUILLE + 12, flexDirection: 'row', gap: 6 },
    tiret: { width: 22, height: HAUT_TIRET, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)' },
  tiretActif: { backgroundColor: '#FFFFFF' },
});
