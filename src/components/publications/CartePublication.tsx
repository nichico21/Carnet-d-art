import React, { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { libelleIlYa } from '../../demo/actualites';
import { formaterNombre } from '../../musees/musees';
import { Publication } from '../../publications/publications';
import { useReaction } from '../../publications/reactions';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { CarrouselPhotos } from './CarrouselPhotos';
import { CommentairesModal } from './CommentairesModal';
import { EntetePublication } from './EntetePublication';

/** Une publication à la façon d'Instagram : auteur, photos sur toute la largeur, actions, « J'aime », légende. */
export function CartePublication({ publication: p }: { publication: Publication }) {
  const { reaction, basculer, aimer, commenter } = useReaction(p.id);
  const [commentairesOuverts, setCommentairesOuverts] = useState(false);
  const aimes = p.aimes + (reaction.aime ? 1 : 0);
  const nbCommentaires = p.commentaires.length + reaction.commentaires.length;

  const envoyer = () => {
    const premiere = p.photos[0];
    const sujet = 'oeuvre' in premiere ? `${premiere.oeuvre.titre}, ${premiere.oeuvre.artiste}` : p.lieu;
    Share.share({ message: [sujet, "Vu sur Carnet d'art"].filter(Boolean).join('\n') }).catch(() => {});
  };

  return (
    <View style={styles.carte}>
      <EntetePublication auteur={p.auteur} lieu={p.lieu} />
      <CarrouselPhotos photos={p.photos} onDoubleToucher={aimer} />

      <View style={styles.actions}>
        <Action icone={reaction.aime ? 'heart' : 'heart-outline'} couleur={reaction.aime ? colors.negative : undefined} libelle={reaction.aime ? "Je n'aime plus" : "J'aime"} onPress={() => basculer('aime')} />
        <Action icone="chatbubble-outline" taille={23} libelle="Commenter" onPress={() => setCommentairesOuverts(true)} />
        <Action icone="repeat-outline" taille={27} couleur={reaction.republie ? colors.positive : undefined} libelle={reaction.republie ? 'Ne plus republier' : 'Republier'} onPress={() => basculer('republie')} />
        <Action icone="paper-plane-outline" taille={23} libelle="Envoyer" onPress={envoyer} />
        <View style={styles.espace} />
        <Action icone={reaction.enregistre ? 'bookmark' : 'bookmark-outline'} taille={23} libelle={reaction.enregistre ? 'Ne plus enregistrer' : 'Enregistrer'} onPress={() => basculer('enregistre')} />
      </View>

      <View style={styles.textes}>
        <Text style={styles.aimes}>{formaterNombre(aimes)} J’aime</Text>
        <Text style={styles.legende}>
          <Text style={styles.auteur}>{p.auteur.nom}</Text> {p.legende}
        </Text>
        {nbCommentaires > 0 ? (
          <Text style={styles.discret} onPress={() => setCommentairesOuverts(true)} accessibilityRole="button">
            {nbCommentaires === 1 ? 'Voir le commentaire' : `Voir les ${nbCommentaires} commentaires`}
          </Text>
        ) : null}
        <Text style={styles.quand}>{libelleIlYa(p.ilYaMinutes)}</Text>
      </View>

      <CommentairesModal visible={commentairesOuverts} commentaires={p.commentaires} miens={reaction.commentaires} onEnvoyer={commenter} onFermer={() => setCommentairesOuverts(false)} />
    </View>
  );
}

function Action({ icone, libelle, onPress, taille = 26, couleur = colors.textPrimary }: { icone: React.ComponentProps<typeof Ionicons>['name']; libelle: string; onPress: () => void; taille?: number; couleur?: string }) {
  return (
    <Pressable style={styles.action} onPress={onPress} hitSlop={6} accessibilityRole="button" accessibilityLabel={libelle}>
      <Ionicons name={icone} size={taille} color={couleur} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  carte: { marginBottom: 22 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingTop: 8 },
  action: { height: 34, alignItems: 'center', justifyContent: 'center' },
  espace: { flex: 1 },
  textes: { paddingHorizontal: 14, paddingTop: 4, gap: 4 },
  aimes: { fontFamily: fonts.uiSemiBold, fontSize: 14, color: colors.textPrimary },
  legende: { fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, color: colors.textPrimary },
  auteur: { fontFamily: fonts.uiSemiBold },
  discret: { fontFamily: fonts.ui, fontSize: 14, color: colors.textSecondary },
  quand: { fontFamily: fonts.ui, fontSize: 12, color: colors.textSecondary },
});
