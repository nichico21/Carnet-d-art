import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { VeilleAccueilScreen } from '../screens/veille/VeilleAccueilScreen';
import { DerniersAjoutsScreen } from '../screens/veille/DerniersAjoutsScreen';
import { PlusConsultesScreen } from '../screens/veille/PlusConsultesScreen';
import { ListeContenusScreen } from '../screens/veille/ListeContenusScreen';
import { ListeContenusParams } from '../veille/rubriques';

export type ExploreStackParamList = {
  VeilleAccueil: undefined;
  DerniersAjouts: undefined;
  PlusConsultes: undefined;
    ListeContenus: ListeContenusParams;
};

const Stack = createNativeStackNavigator<ExploreStackParamList>();

export function ExploreStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="VeilleAccueil" component={VeilleAccueilScreen} />
      <Stack.Screen name="DerniersAjouts" component={DerniersAjoutsScreen} />
      <Stack.Screen name="PlusConsultes" component={PlusConsultesScreen} />
            <Stack.Screen name="ListeContenus" component={ListeContenusScreen} />
    </Stack.Navigator>
  );
}