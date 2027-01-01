import React, { useRef, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { ratioDimensions } from '../../oeuvres/rangees';
import { PhotoPublication, ratioPublication } from '../../publications/publications';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { PhotoCadree } from './PhotoCadree';

const BLEU = '#0095F6';
const DELAI_DOUBLE_TOUCHER = 300;

/** Les photos d'une publication sur toute la largeur de l'écran, que l'on fait défiler, avec une bulle par photo en dessous. */
export function CarrouselPhotos({ photos, onDoubleToucher }: { photos: readonly PhotoPublication[]; onDoubleToucher?: () => void }) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const premiere = photos[0];
  const [ratio, setRatio] = useState(() => ('uri' in premiere ? premiere.ratio : ratioDimensions(premiere.oeuvre.dimensions)));
  const dernierToucher = useRef(0);

  const toucher = () => {
    const maintenant = Date.now();
    if (maintenant - dernierToucher.current < DELAI_DOUBLE_TOUCHER) onDoubleToucher?.();
    dernierToucher.current = maintenant;
  };
  const surDefilement = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    setIndex(Math.min(photos.length - 1, Math.max(0, i)));
  };

  return (
    <View>
      <ScrollView horizontal pagingEnabled nestedScrollEnabled scrollEnabled={photos.length > 1} showsHorizontalScrollIndicator={false} onScroll={surDefilement} scrollEventThrottle={16}>
        {photos.map((p, i) => (
          <Pressable key={p.id} onPress={toucher} disabled={!onDoubleToucher} style={{ width, height: Math.round(width / ratioPublication(ratio)), backgroundColor: colors.stone }}>
            <PhotoCadree photo={p} onRatio={i === 0 ? setRatio : undefined} />
          </Pressable>
        ))}
      </ScrollView>
      {photos.length > 1 ? (
        <>
          <View style={styles.compteur} pointerEvents="none">
            <Text style={styles.compteurTexte}>
              {index + 1}/{photos.length}
            </Text>
          </View>
          <View style={styles.bulles} accessibilityLabel={`Photo ${index + 1} sur ${photos.length}`}>
            {photos.map((p, i) => (
              <View key={p.id} style={[styles.bulle, i === index && styles.bulleActive]} />
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  compteur: { position: 'absolute', top: 12, right: 12, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, backgroundColor: 'rgba(23,21,19,0.65)' },
  compteurTexte: { fontFamily: fonts.uiMedium, fontSize: 12, color: '#FFFFFF' },
  bulles: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 5, paddingTop: 10, paddingHorizontal: 20 },
  bulle: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#CFCAC2' },
  bulleActive: { backgroundColor: BLEU },
});
