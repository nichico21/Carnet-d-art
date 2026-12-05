import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MUSEES } from '../../data/musees.generated';
import { LieuPropose, chercherLieux, libelleLieu } from '../../visites/lieux';
import { aujourdhuiISO, dateEnToutesLettres } from '../../visites/visites';
import { Calendrier } from './Calendrier';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';

const LIEUX: LieuPropose[] = MUSEES.map((m) => ({ id: m.id, nom: m.nom, ville: m.ville, imageUrl: m.imageUrl }));

export interface ChoixVisite {
  /** Le jour de la visite, AAAA-MM-JJ. */
  date: string;
  /** Le lieu (vide pour la visite d'une exposition : c'est l'exposition qui le donne). */
  lieu: string;
  /** L'image du musée choisi, s'il y en a une. */
  imageUrl?: string;
}

interface Props {
  visible: boolean;
  /** « exposition » : on ne choisit que le jour ; « libre » : visite hors exposition, on choisit aussi le lieu. */
  mode: 'exposition' | 'libre';
  /** Le nom de l'exposition, rappelé en haut. */
  exposition?: string;
  onFermer: () => void;
  onConfirmer: (choix: ChoixVisite) => void;
}

/** La création d'une visite : le jour (calendrier) et, hors exposition, le lieu (un musée du catalogue, ou ce qu'on veut). */
export function NouvelleVisite({ visible, mode, exposition, onFermer, onConfirmer }: Props) {
  const insets = useSafeAreaInsets();
  const [date, setDate] = useState(aujourdhuiISO());
  const [saisie, setSaisie] = useState('');
  const [lieu, setLieu] = useState<LieuPropose | null>(null);

  // chaque ouverture repart d'aujourd'hui, sans lieu
  useEffect(() => {
    if (visible) {
      setDate(aujourdhuiISO());
      setSaisie('');
      setLieu(null);
    }
  }, [visible]);

  const suggestions = useMemo(() => (lieu ? [] : chercherLieux(saisie, LIEUX)), [saisie, lieu]);

  const confirmer = () => {
    if (mode === 'exposition') onConfirmer({ date, lieu: '' });
    else onConfirmer({ date, lieu: lieu ? libelleLieu(lieu) : saisie.trim(), ...(lieu?.imageUrl ? { imageUrl: lieu.imageUrl } : {}) });
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onFermer} statusBarTranslucent>
      <View style={[styles.container, { paddingTop: insets.top + 8 }]}>
        <View style={styles.entete}>
          <View style={styles.enteteTextes}>
            <Text style={styles.titre}>{mode === 'exposition' ? 'Commencer ma visite' : 'Nouvelle visite'}</Text>
            {exposition ? (
              <Text style={styles.sousTitre} numberOfLines={2}>
                {exposition}
              </Text>
            ) : null}
          </View>
          <Pressable onPress={onFermer} hitSlop={10} accessibilityRole="button" accessibilityLabel="Fermer">
            <Ionicons name="close" size={26} color={colors.textPrimary} />
          </Pressable>
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.contenu}>
          {mode === 'libre' ? (
            <View>
              <Text style={styles.etiquette}>Où ?</Text>
              <TextInput
                style={styles.champ}
                value={saisie}
                onChangeText={(t) => {
                  setSaisie(t);
                  setLieu(null);
                }}
                placeholder="Un musée, une galerie, une ville… (facultatif)"
                placeholderTextColor={colors.textSecondary}
                autoCorrect={false}
              />
              {suggestions.map((l) => (
                <Pressable
                  key={l.id}
                  style={styles.suggestion}
                  onPress={() => {
                    setLieu(l);
                    setSaisie(libelleLieu(l));
                  }}
                  accessibilityRole="button"
                >
                  <Ionicons name="location-outline" size={18} color={colors.textSecondary} />
                  <View style={styles.suggestionTextes}>
                    <Text style={styles.suggestionNom} numberOfLines={1}>
                      {l.nom}
                    </Text>
                    {l.ville ? <Text style={styles.suggestionVille}>{l.ville}</Text> : null}
                  </View>
                </Pressable>
              ))}
              <Text style={styles.aide}>{lieu ? "La photo de ce musée s'affichera en haut de la visite." : 'Choisis un musée de la liste pour afficher sa photo en haut de la visite.'}</Text>
            </View>
          ) : null}

          <Text style={[styles.etiquette, mode === 'libre' ? styles.separe : null]}>Quel jour ?</Text>
          <Text style={styles.dateChoisie}>{dateEnToutesLettres(date)}</Text>
          <Calendrier valeur={date} onChoisir={setDate} />

          <Pressable style={styles.bouton} onPress={confirmer} accessibilityRole="button">
            <Text style={styles.boutonTexte}>Commencer la visite</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  entete: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12 },
  enteteTextes: { flex: 1, marginRight: 12 },
  titre: { fontFamily: fonts.display, fontSize: 28, lineHeight: 31, color: colors.textPrimary },
  sousTitre: { marginTop: 4, fontFamily: fonts.ui, fontSize: 14, color: colors.textSecondary },
  contenu: { paddingHorizontal: 20, paddingBottom: 48 },
  etiquette: { marginTop: 8, marginBottom: 8, fontFamily: fonts.uiMedium, fontSize: 14, color: colors.textSecondary },
  separe: { marginTop: 24 },
  champ: { height: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, backgroundColor: colors.surface, fontFamily: fonts.ui, fontSize: 15, color: colors.textPrimary },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  suggestionTextes: { flex: 1 },
  suggestionNom: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.textPrimary },
  suggestionVille: { marginTop: 1, fontFamily: fonts.ui, fontSize: 13, color: colors.textSecondary },
  aide: { marginTop: 8, fontFamily: fonts.ui, fontSize: 13, lineHeight: 18, color: colors.textSecondary },
  dateChoisie: { marginBottom: 12, fontFamily: fonts.display, fontSize: 22, color: colors.textPrimary },
  bouton: { marginTop: 24, height: 52, borderRadius: 26, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  boutonTexte: { fontFamily: fonts.uiSemiBold, fontSize: 16, color: '#FFFFFF' },
});
