import React, { useEffect, useState } from 'react';
import { Image } from 'expo-image';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { analyserTags, LIMITES_PROFIL, ProfilInfos } from '../../profil/profil';
import { choisirPhoto } from '../../profil/photo';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { CouvertureChamp } from './CouvertureChamp';

interface Props {
  visible: boolean;
  infos: ProfilInfos;
  photo?: string;
  onFermer: () => void;
  /** `photo` vaut undefined quand la photo est retirée. */
  onEnregistrer: (infos: ProfilInfos, photo: string | undefined) => void;
}

const MESSAGES: Record<'indisponible' | 'trop_lourde', string> = {
  indisponible: "La galerie n'est pas disponible dans cette version de l'application : elle le sera après la prochaine mise à jour.",
  trop_lourde: 'Cette photo est trop lourde : choisis-en une plus légère.',
};

/** Fenêtre pour modifier son profil : photo, nom, ville, présentation, citation et étiquettes. */
export function ProfilEdition({ visible, infos, photo, onFermer, onEnregistrer }: Props) {
  const [nom, setNom] = useState('');
  const [ville, setVille] = useState('');
  const [bio, setBio] = useState('');
  const [citation, setCitation] = useState('');
  const [tags, setTags] = useState('');
  const [photoChoisie, setPhotoChoisie] = useState<string | undefined>(undefined);
  const [message, setMessage] = useState('');

  // à chaque ouverture, on repart des informations enregistrées
  useEffect(() => {
    if (!visible) return;
    setNom(infos.nom);
    setVille(infos.ville);
    setBio(infos.bio);
    setCitation(infos.citation);
    setTags(infos.tags.join(', '));
    setPhotoChoisie(photo);
    setMessage('');
  }, [visible, infos, photo]);

  const choisir = async () => {
    setMessage('');
    const resultat = await choisirPhoto();
    if (resultat.ok) setPhotoChoisie(resultat.uri);
    else if (resultat.raison !== 'annule') setMessage(MESSAGES[resultat.raison]);
  };

  const enregistrer = () => {
    onEnregistrer({ nom, ville, bio, citation, tags: analyserTags(tags) }, photoChoisie);
    onFermer();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onFermer}>
      <View style={styles.container}>
        <View style={styles.entete}>
          <Pressable onPress={onFermer} hitSlop={8} accessibilityRole="button" accessibilityLabel="Annuler">
            <Ionicons name="close" size={24} color={colors.textPrimary} />
          </Pressable>
          <Text style={styles.titre}>Mon profil</Text>
          <Pressable onPress={enregistrer} hitSlop={8} accessibilityRole="button">
            <Text style={styles.enregistrer}>Enregistrer</Text>
          </Pressable>
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.contenu}>
          <View style={styles.photoBloc}>
            <View style={styles.photo}>
              {photoChoisie ? <Image source={{ uri: photoChoisie }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Ionicons name="person" size={44} color={colors.textSecondary} />}
            </View>
            <View style={styles.photoActions}>
              <Pressable onPress={choisir} style={styles.bouton} accessibilityRole="button">
                <Ionicons name="image-outline" size={18} color={colors.textPrimary} />
                <Text style={styles.boutonTexte}>{photoChoisie ? 'Changer la photo' : 'Choisir une photo'}</Text>
              </Pressable>
              {photoChoisie ? (
                <Pressable onPress={() => setPhotoChoisie(undefined)} style={styles.bouton} accessibilityRole="button">
                  <Ionicons name="trash-outline" size={18} color={colors.textPrimary} />
                  <Text style={styles.boutonTexte}>Retirer</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
          {message ? <Text style={styles.message}>{message}</Text> : null}
          <CouvertureChamp />
          <Champ libelle="Nom ou pseudo" valeur={nom} onChange={setNom} max={LIMITES_PROFIL.nom} placeholder="Comment veux-tu t'appeler ?" />
          <Champ libelle="Ville" valeur={ville} onChange={setVille} max={LIMITES_PROFIL.ville} placeholder="Paris, France" />
          <Champ libelle="Présentation" valeur={bio} onChange={setBio} max={LIMITES_PROFIL.bio} placeholder="Amoureux des lumières, des paysages…" multiligne />
          <Champ libelle="Citation" valeur={citation} onChange={setCitation} max={LIMITES_PROFIL.citation} placeholder="Ce que l'art est pour toi" multiligne />
          <Champ libelle="Étiquettes" valeur={tags} onChange={setTags} aide={`Sépare-les par des virgules (${LIMITES_PROFIL.tags} au plus).`} placeholder="Paysages, Nocturnes, Art moderne" multiligne />
        </ScrollView>
      </View>
    </Modal>
  );
}

function Champ({ libelle, valeur, onChange, max, placeholder, multiligne, aide }: { libelle: string; valeur: string; onChange: (t: string) => void; max?: number; placeholder?: string; multiligne?: boolean; aide?: string }) {
  return (
    <View style={styles.champ}>
      <View style={styles.champEntete}>
        <Text style={styles.libelle}>{libelle}</Text>
        {max ? (
          <Text style={styles.compteur}>
            {valeur.length}/{max}
          </Text>
        ) : null}
      </View>
      <TextInput
        value={valeur}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        maxLength={max}
        multiline={multiligne}
        style={[styles.saisie, multiligne ? styles.saisieLongue : null]}
      />
      {aide ? <Text style={styles.aide}>{aide}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  entete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 52, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  titre: { fontFamily: fonts.display, fontSize: 24, color: colors.textPrimary },
  enregistrer: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.accent },
  contenu: { padding: 20, paddingBottom: 60 },
  photoBloc: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  photo: { width: 88, height: 88, borderRadius: 44, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.stone },
  photoActions: { flex: 1, gap: 8 },
  bouton: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, height: 40, borderRadius: 20, backgroundColor: colors.stone },
  boutonTexte: { fontFamily: fonts.uiMedium, fontSize: 14, color: colors.textPrimary },
  message: { marginTop: 12, fontFamily: fonts.ui, fontSize: 13, lineHeight: 18, color: colors.accent },
  champ: { marginTop: 22 },
  champEntete: { flexDirection: 'row', justifyContent: 'space-between' },
  libelle: { fontFamily: fonts.uiMedium, fontSize: 13, color: colors.textSecondary },
  compteur: { fontFamily: fonts.ui, fontSize: 12, color: colors.textSecondary },
  saisie: { marginTop: 6, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, fontFamily: fonts.ui, fontSize: 15, color: colors.textPrimary },
  saisieLongue: { minHeight: 76, textAlignVertical: 'top' },
  aide: { marginTop: 4, fontFamily: fonts.ui, fontSize: 12, color: colors.textSecondary },
});
