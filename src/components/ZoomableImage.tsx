import React from 'react';
import { StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

/**
 * Image plein écran avec pincement pour zoomer et glisser une fois zoomée.
 * Double-tap pour zoomer/dézoomer rapidement.
 * Le déplacement reste borné à l'œuvre : jamais de fond visible autour.
 * `onZoom` prévient le parent quand l'image est zoomée (pour bloquer le défilement entre photos).
 */
export function ZoomableImage({ uri, onZoom }: { uri: string; onZoom?: (zoome: boolean) => void }) {
  const echelle = useSharedValue(1);
  const echelleDepart = useSharedValue(1);
  const translationX = useSharedValue(0);
  const translationY = useSharedValue(0);
  const decalageDepartX = useSharedValue(0);
  const decalageDepartY = useSharedValue(0);
  // taille de la zone d'affichage et taille réelle de l'image
  const largeurZone = useSharedValue(0);
  const hauteurZone = useSharedValue(0);
  const largeurImage = useSharedValue(0);
  const hauteurImage = useSharedValue(0);

  /** Ramène le déplacement dans les limites de l'œuvre affichée. */
  const recadrer = () => {
    'worklet';
    const lz = largeurZone.value;
    const hz = hauteurZone.value;
    if (lz <= 0 || hz <= 0) return;
    const li = largeurImage.value > 0 ? largeurImage.value : lz;
    const hi = hauteurImage.value > 0 ? hauteurImage.value : hz;
    // taille de l'œuvre une fois ajustée à la zone (contentFit="contain"), puis zoomée
    const ajuste = Math.min(lz / li, hz / hi);
    const largeurAffichee = li * ajuste * echelle.value;
    const hauteurAffichee = hi * ajuste * echelle.value;
    const maxX = Math.max(0, (largeurAffichee - lz) / 2);
    const maxY = Math.max(0, (hauteurAffichee - hz) / 2);
    translationX.value = Math.min(Math.max(translationX.value, -maxX), maxX);
    translationY.value = Math.min(Math.max(translationY.value, -maxY), maxY);
  };

  useAnimatedReaction(
    () => echelle.value > 1.01,
    (maintenant, avant) => {
      if (maintenant !== avant && onZoom) runOnJS(onZoom)(maintenant);
    },
  );

  const pincement = Gesture.Pinch()
    .onStart(() => {
      echelleDepart.value = echelle.value;
    })
    .onUpdate((e) => {
      echelle.value = Math.min(Math.max(echelleDepart.value * e.scale, 1), 4);
      recadrer();
    })
    .onEnd(() => {
      if (echelle.value < 1.05) {
        echelle.value = withTiming(1);
        translationX.value = withTiming(0);
        translationY.value = withTiming(0);
      }
    });

  const glisser = Gesture.Pan()
    .manualActivation(true)
    .onTouchesMove((_e, gestionnaire) => {
      // image non zoomée : on laisse le balayage à la liste de photos
      if (echelle.value > 1) gestionnaire.activate();
      else gestionnaire.fail();
    })
    .onStart(() => {
      decalageDepartX.value = translationX.value;
      decalageDepartY.value = translationY.value;
    })
    .onUpdate((e) => {
      if (echelle.value > 1) {
        translationX.value = decalageDepartX.value + e.translationX;
        translationY.value = decalageDepartY.value + e.translationY;
        recadrer();
      }
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      if (echelle.value > 1) {
        echelle.value = withTiming(1);
        translationX.value = withTiming(0);
        translationY.value = withTiming(0);
      } else {
        echelle.value = withTiming(2.5);
      }
    });

  const geste = Gesture.Simultaneous(pincement, glisser, doubleTap);

  const styleAnime = useAnimatedStyle(() => ({
    transform: [
      { translateX: translationX.value },
      { translateY: translationY.value },
      { scale: echelle.value },
    ],
  }));

  return (
    <GestureDetector gesture={geste}>
      <Animated.View
        style={[StyleSheet.absoluteFill, styleAnime]}
        onLayout={(e) => {
          largeurZone.value = e.nativeEvent.layout.width;
          hauteurZone.value = e.nativeEvent.layout.height;
        }}
      >
        <Image
          source={{ uri }}
          style={styles.image}
          contentFit="contain"
          cachePolicy="memory-disk"
          onLoad={(e) => {
            largeurImage.value = e.source.width;
            hauteurImage.value = e.source.height;
          }}
        />
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', height: '100%' },
});