import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { ContenuVeille, TYPE_VEILLE_COLORS, TYPE_VEILLE_LABELS } from '../../types/veille';
import { hauteurBandeau, hauteurImageEmpilee, imageAvecTexte, titreAffiche } from '../../veille/affichage';
import { fonts } from '../../theme/typography';
import { SourceLogo } from './SourceLogo';

const FOND = '#171513';
const DEGRADE = ['rgba(10,8,6,0)', 'rgba(10,8,6,0.55)', 'rgba(10,8,6,0.9)'] as const;
const POINTS = [0, 0.5, 1] as const;
const FONDU = ['rgba(23,21,19,0)', FOND] as const;

interface Props {
  contenus: readonly ContenuVeille[];
  onOuvrir: (contenu: ContenuVeille) => void;
}

/**
 * Grand visuel pleine largeur : les contenus à la une, que l'on balaie ; des tirets indiquent la position.
 * Les contenus dont l'image porte déjà du texte (Arte) montrent l'image en haut, sans rien par-dessus, et leur titre en dessous ;
 * les autres montrent l'image à fond perdu, le titre posé dessus.
 */
export function BandeauVeille({ contenus, onOuvrir }: Props) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const hauteur = hauteurBandeau(width);

  return (
    <View style={{ height: hauteur }}>
      <FlatList
        data={contenus}
        keyExtractor={(c: ContenuVeille) => c.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        getItemLayout={(_donnees: unknown, i: number) => ({ length: width, offset: width * i, index: i })}
        onMomentumScrollEnd={(e: { nativeEvent: { contentOffset: { x: number } } }) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item }: { item: ContenuVeille }) => <Diapositive contenu={item} largeur={width} hauteur={hauteur} onOuvrir={onOuvrir} />}
      />
      {contenus.length > 1 ? (
        <View style={styles.tirets} pointerEvents="none">
          {contenus.map((c, i) => (
            <View key={c.id} style={[styles.tiret, i === index ? styles.tiretActif : null]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Diapositive({ contenu, largeur, hauteur, onOuvrir }: { contenu: ContenuVeille; largeur: number; hauteur: number; onOuvrir: (c: ContenuVeille) => void }) {
  const empilee = imageAvecTexte(contenu.imageUrl);
  const titre = titreAffiche(contenu.titre, contenu.source);

  const meta = (
    <View style={styles.metaLigne}>
      <View style={[styles.pastille, { backgroundColor: TYPE_VEILLE_COLORS[contenu.type] }]}>
        <Text style={styles.pastilleTexte}>{TYPE_VEILLE_LABELS[contenu.type].toUpperCase()}</Text>
      </View>
      {contenu.duree ? <Text style={styles.duree}>{contenu.duree}</Text> : null}
    </View>
  );
  const source = (
    <View style={styles.sourceLigne}>
      <SourceLogo url={contenu.url} size={16} />
      <Text style={styles.source} numberOfLines={1}>
        {contenu.source}
      </Text>
    </View>
  );

  if (empilee) {
    return (
      <Pressable onPress={() => onOuvrir(contenu)} style={[styles.diapositive, { width: largeur, height: hauteur }]} accessibilityRole="button" accessibilityLabel={titre}>
        <View style={{ height: hauteurImageEmpilee(largeur) }}>
          {contenu.imageUrl ? <Image source={{ uri: contenu.imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} cachePolicy="memory-disk" /> : null}
          <LinearGradient colors={FONDU} style={styles.fondu} pointerEvents="none" />
        </View>
        <View style={styles.texteEmpile}>
          {meta}
          <Text style={styles.titreEmpile} numberOfLines={2}>
            {titre}
          </Text>
          {source}
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable onPress={() => onOuvrir(contenu)} style={[styles.diapositive, { width: largeur, height: hauteur, justifyContent: 'flex-end' }]} accessibilityRole="button" accessibilityLabel={titre}>
      {contenu.imageUrl ? <Image source={{ uri: contenu.imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} cachePolicy="memory-disk" /> : null}
      <LinearGradient colors={DEGRADE} locations={POINTS} style={styles.degrade} pointerEvents="none" />
      <View style={styles.textes}>
        {meta}
        <Text style={styles.titre} numberOfLines={3}>
          {titre}
        </Text>
        {source}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  diapositive: { backgroundColor: FOND },
  degrade: { position: 'absolute', bottom: 0, left: 0, right: 0, height: '70%' },
  fondu: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 60 },
  textes: { paddingHorizontal: 20, paddingBottom: 44 },
  texteEmpile: { paddingHorizontal: 20, paddingTop: 6 },
  metaLigne: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pastille: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  pastilleTexte: { fontFamily: fonts.uiSemiBold, fontSize: 10.5, letterSpacing: 0.8, color: '#FFFFFF' },
  duree: { fontFamily: fonts.uiMedium, fontSize: 13, color: 'rgba(255,255,255,0.85)' },
  titre: { marginTop: 12, fontFamily: fonts.display, fontSize: 30, lineHeight: 33, color: '#FFFFFF' },
  titreEmpile: { marginTop: 10, fontFamily: fonts.display, fontSize: 25, lineHeight: 28, color: '#FFFFFF' },
  sourceLigne: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 10 },
  source: { flex: 1, fontFamily: fonts.uiMedium, fontSize: 14, color: 'rgba(255,255,255,0.9)' },
  tirets: { position: 'absolute', left: 20, bottom: 18, flexDirection: 'row', gap: 6 },
  tiret: { width: 22, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)' },
  tiretActif: { backgroundColor: '#FFFFFF' },
});
