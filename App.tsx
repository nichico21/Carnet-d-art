import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import {
  CormorantGaramond_400Regular,
  CormorantGaramond_500Medium,
  CormorantGaramond_600SemiBold,
  CormorantGaramond_700Bold,
} from '@expo-google-fonts/cormorant-garamond';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from '@expo-google-fonts/inter';
import { useEffect, useState } from 'react';
import { chargerDonneesDistantes } from './src/data/remote';

export default function App() {
  const [fontsLoaded] = useFonts({
    CormorantGaramond_400Regular,
    CormorantGaramond_500Medium,
    CormorantGaramond_600SemiBold,
    CormorantGaramond_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

    const [donneesPretes, setDonneesPretes] = useState(false);
  useEffect(() => {
    chargerDonneesDistantes().finally(() => setDonneesPretes(true));
  }, []);

  if (!fontsLoaded || !donneesPretes) return null;

  // Chargés ici (et non en haut du fichier) pour que les écrans lisent les données déjà mises à jour.
  const { CarnetProvider } = require('./src/store/CarnetContext');
  const { RootTabs } = require('./src/navigation/RootTabs');

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <CarnetProvider>
          <NavigationContainer>
            <RootTabs />
          </NavigationContainer>
          <StatusBar style="dark" />
        </CarnetProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}