import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Artwork } from '../types/artwork';
import { colors } from '../theme/colors';

/**
 * Couverture d'une œuvre : la vraie image, redimensionnée en vignette
 * légère par défaut. "contentFit" reste "cover" (remplit le cadre, quitte
 * à recadrer) sauf demande explicite de "contain" (l'image entière est
 * visible, quitte à laisser un peu de fond de part et d'autre).
 * En cas d'échec (429, réseau...), jusqu'à 2 nouvelles tentatives avec un
 * délai croissant avant de basculer sur un aplat neutre en repli.
 */
export function ArtworkCover({
  artwork,
  width = 500,
  contentFit = 'cover',
  onRatio,
  apercu = false,
}: {
  artwork: Artwork;
  width?: number;
  contentFit?: 'cover' | 'contain';
  /** Reçoit le rapport largeur / hauteur réel de l'image, une fois celle-ci chargée. */
  onRatio?: (ratio: number) => void;
  /** Pour une grande image : montre la vignette de la grille en attendant qu'elle soit chargée. */
  apercu?: boolean;
}) {
  const [tentative, setTentative] = useState(0);
  const [echecDefinitif, setEchecDefinitif] = useState(false);
  const uri = artwork.imageUrl ? `${artwork.imageUrl}?width=${width}` : undefined;

  if (uri && !echecDefinitif) {
    return (
      <Image
        key={tentative}
        source={{ uri }}
        placeholder={apercu ? { uri: `${artwork.imageUrl}?width=500` } : undefined}
        placeholderContentFit={contentFit}
        style={styles.image}
        contentFit={contentFit}
        transition={150}
        cachePolicy="memory-disk"
        onLoad={(e) => {
          if (onRatio && e.source.width > 0 && e.source.height > 0) onRatio(e.source.width / e.source.height);
        }}
        onError={() => {
          if (tentative < 2) {
            setTimeout(() => setTentative((t) => t + 1), 1500 * (tentative + 1));
          } else {
            setEchecDefinitif(true);
          }
        }}
      />
    );
  }

  return <View style={styles.repli} />;
}

const styles = StyleSheet.create({
  image: {
    width: '100%',
    height: '100%',
  },
  repli: {
    flex: 1,
    backgroundColor: colors.border,
  },
});