import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { PhotoPublication } from '../../publications/publications';
import { colors } from '../../theme/colors';
import { ArtworkCover } from '../ArtworkCover';

/** Une photo de publication, qui remplit son cadre : une œuvre (entière ou en gros plan) ou une image du téléphone. */
export function PhotoCadree({ photo, width = 1200, onRatio }: { photo: PhotoPublication; width?: number; onRatio?: (ratio: number) => void }) {
  if ('uri' in photo) return <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />;
  const { zoom, x, y } = photo.cadrage ?? { zoom: 1, x: 0, y: 0 };
  return (
    <View style={styles.cadre}>
      <View style={{ position: 'absolute', width: `${zoom * 100}%`, height: `${zoom * 100}%`, left: `${-(zoom - 1) * x * 100}%`, top: `${-(zoom - 1) * y * 100}%` }}>
        <ArtworkCover artwork={photo.oeuvre} width={width} apercu={width > 500} onRatio={onRatio} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cadre: { ...StyleSheet.absoluteFill, overflow: 'hidden', backgroundColor: colors.stone },
});
