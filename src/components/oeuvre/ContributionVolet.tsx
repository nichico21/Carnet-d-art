import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Artwork } from '../../types/artwork';
import { StarRating } from '../StarRating';
import { useContribution } from '../../store/contributions';
import { LONGUEUR_MAX_COMMENTAIRE, analyserDate, dateDuJour, formaterDate, masquerDate } from '../../store/contributionsCore';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';

interface Props {
  artwork: Artwork;
  note: number;
  onChangeNote: (note: number) => void;
  /** Appelée quand un champ de saisie prend le focus : `y` est la position du bloc dans le volet, pour que la page le remonte au-dessus du clavier. */
  onFocusBloc: (y: number) => void;
}

/** Le volet « Contribution » : ma note, mon commentaire personnel, et les fois où j'ai vu l'œuvre en vrai. Tout reste sur le téléphone. */
export function ContributionVolet({ artwork, note, onChangeNote, onFocusBloc }: Props) {
  const { contribution, pret, definirCommentaire, ajouterVisite, supprimerVisite } = useContribution(artwork.id);
  const positions = useRef({ commentaire: 0, visites: 0 });

  // Le commentaire : on le reprend du téléphone une fois lu, puis on enregistre après une pause de frappe, en quittant le champ et en fermant la page
  const [texte, setTexte] = useState('');
  const [charge, setCharge] = useState(false);
  const [enregistre, setEnregistre] = useState(false);
  const texteRef = useRef('');
  const aEnvoyer = useRef(false);

  useEffect(() => {
    if (pret && !charge) {
      setTexte(contribution.commentaire);
      texteRef.current = contribution.commentaire;
      setCharge(true);
    }
  }, [pret, charge, contribution.commentaire]);

  const envoyer = () => {
    if (!aEnvoyer.current) return;
    aEnvoyer.current = false;
    void definirCommentaire(texteRef.current);
    setEnregistre(true);
  };
  useEffect(() => {
    if (!charge) return;
    const minuteur = setTimeout(envoyer, 700);
    return () => clearTimeout(minuteur);
  }, [texte]);
  useEffect(
    () => () => {
      if (aEnvoyer.current) void definirCommentaire(texteRef.current);
    },
    [],
  );

  // « Vu en vrai »
  const [formOuvert, setFormOuvert] = useState(false);
  const [date, setDate] = useState(dateDuJour());
  const [musee, setMusee] = useState(artwork.lieuConservation);
  const [erreur, setErreur] = useState<string | null>(null);

  const ouvrirFormulaire = () => {
    setDate(dateDuJour());
    setMusee(artwork.lieuConservation);
    setErreur(null);
    setFormOuvert(true);
  };
  const enregistrerVisite = () => {
    const iso = analyserDate(date);
    if (!iso) {
      setErreur('Date invalide : écrivez-la sous la forme JJ/MM/AAAA, sans date à venir.');
      return;
    }
    void ajouterVisite({ date: iso, musee: musee.trim() || artwork.lieuConservation });
    setFormOuvert(false);
  };
  const confirmerSuppression = (id: string, libelle: string) =>
    Alert.alert('Supprimer cette visite ?', libelle, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => void supprimerVisite(id) },
    ]);

  return (
    <View style={styles.volet}>
      <View style={styles.bloc}>
        <Text style={styles.titre}>Ma note</Text>
        <View style={styles.noteLigne}>
          <StarRating value={note} onChange={onChangeNote} />
          <Text style={styles.note}>{note.toFixed(1).replace('.', ',')}</Text>
        </View>
      </View>

      <View style={styles.bloc} onLayout={(e) => (positions.current.commentaire = e.nativeEvent.layout.y)}>
        <Text style={styles.titre}>Mon commentaire</Text>
        <TextInput
          style={styles.champ}
          value={texte}
          onChangeText={(t) => {
            texteRef.current = t;
            aEnvoyer.current = true;
            setEnregistre(false);
            setTexte(t);
          }}
          onFocus={() => onFocusBloc(positions.current.commentaire)}
          onBlur={envoyer}
          placeholder="Une impression, un souvenir, ce que l'œuvre vous inspire…"
          placeholderTextColor={colors.textSecondary}
          multiline
          maxLength={LONGUEUR_MAX_COMMENTAIRE}
          textAlignVertical="top"
        />
        <Text style={styles.aide}>{enregistre ? 'Enregistré sur ce téléphone' : 'Visible par vous seul, enregistré sur ce téléphone'}</Text>
      </View>

      <View style={styles.bloc} onLayout={(e) => (positions.current.visites = e.nativeEvent.layout.y)}>
        <Text style={styles.titre}>Vu en vrai</Text>
        {contribution.visites.map((v) => (
          <View key={v.id} style={styles.visite}>
            <Ionicons name="location-outline" size={18} color={colors.accent} />
            <Text style={styles.visiteTexte}>
              <Text style={styles.visiteDate}>{formaterDate(v.date)}</Text>
              {v.musee ? ` · ${v.musee}` : ''}
            </Text>
            <Pressable onPress={() => confirmerSuppression(v.id, `${formaterDate(v.date)}${v.musee ? ` · ${v.musee}` : ''}`)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Supprimer cette visite">
              <Ionicons name="trash-outline" size={18} color={colors.textSecondary} />
            </Pressable>
          </View>
        ))}

        {formOuvert ? (
          <View style={styles.formulaire}>
            <Text style={styles.etiquette}>Date de la visite</Text>
            <TextInput
              style={styles.champCourt}
              value={date}
              onChangeText={(t) => {
                setErreur(null);
                setDate(masquerDate(t));
              }}
              onFocus={() => onFocusBloc(positions.current.visites)}
              keyboardType="number-pad"
              maxLength={10}
              placeholder="JJ/MM/AAAA"
              placeholderTextColor={colors.textSecondary}
            />
            <Text style={styles.etiquette}>Lieu</Text>
            <TextInput
              style={styles.champCourt}
              value={musee}
              onChangeText={setMusee}
              onFocus={() => onFocusBloc(positions.current.visites)}
              placeholder="Musée ou lieu de la visite"
              placeholderTextColor={colors.textSecondary}
            />
            {erreur ? <Text style={styles.erreur}>{erreur}</Text> : null}
            <View style={styles.boutons}>
              <Pressable style={styles.boutonSecondaire} onPress={() => setFormOuvert(false)} accessibilityRole="button">
                <Text style={styles.boutonSecondaireTexte}>Annuler</Text>
              </Pressable>
              <Pressable style={styles.boutonPrincipal} onPress={enregistrerVisite} accessibilityRole="button">
                <Text style={styles.boutonPrincipalTexte}>Enregistrer</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <Pressable style={styles.ajouter} onPress={ouvrirFormulaire} accessibilityRole="button">
            <Ionicons name="add-circle-outline" size={20} color={colors.accent} />
            <Text style={styles.ajouterTexte}>{contribution.visites.length ? 'Ajouter une autre visite' : "J'ai vu cette œuvre en vrai"}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  volet: { paddingHorizontal: 20, paddingTop: 8 },
  bloc: { marginTop: 22 },
  titre: { fontFamily: fonts.display, fontSize: 21, color: colors.textPrimary, marginBottom: 10 },
  noteLigne: { flexDirection: 'row', alignItems: 'center' },
  note: { marginLeft: 12, fontFamily: fonts.uiSemiBold, fontSize: 16, color: colors.textPrimary },
  champ: { minHeight: 110, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 14, backgroundColor: colors.surface, fontFamily: fonts.ui, fontSize: 15, lineHeight: 22, color: colors.textPrimary },
  aide: { marginTop: 6, fontFamily: fonts.ui, fontSize: 12, color: colors.textSecondary },
  visite: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  visiteTexte: { flex: 1, fontFamily: fonts.ui, fontSize: 15, lineHeight: 21, color: colors.textPrimary },
  visiteDate: { fontFamily: fonts.uiSemiBold },
  ajouter: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 },
  ajouterTexte: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.accent },
  formulaire: { marginTop: 8, padding: 14, borderRadius: 14, backgroundColor: colors.stone },
  etiquette: { marginTop: 8, marginBottom: 6, fontFamily: fonts.uiMedium, fontSize: 13, color: colors.textSecondary },
  champCourt: { height: 46, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, backgroundColor: colors.surface, fontFamily: fonts.ui, fontSize: 15, color: colors.textPrimary },
  erreur: { marginTop: 8, fontFamily: fonts.ui, fontSize: 13, lineHeight: 18, color: colors.negative },
  boutons: { flexDirection: 'row', gap: 10, marginTop: 14 },
  boutonSecondaire: { flex: 1, height: 44, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  boutonSecondaireTexte: { fontFamily: fonts.uiSemiBold, fontSize: 14, color: colors.textPrimary },
  boutonPrincipal: { flex: 1, height: 44, borderRadius: 12, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  boutonPrincipalTexte: { fontFamily: fonts.uiSemiBold, fontSize: 14, color: '#FFFFFF' },
});
