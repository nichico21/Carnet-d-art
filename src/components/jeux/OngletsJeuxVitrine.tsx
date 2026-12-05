import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ArtworkCover } from '../ArtworkCover';
import { JeuDef } from '../../types/jeux';
import { Artwork } from '../../types/artwork';
import { LigneJeu, JoueurClasse, espacerMilliers } from '../../games/vitrine';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';

function Apercu({ texte }: { texte: string }) {
  return (
    <View style={styles.apercu}>
      <Ionicons name="information-circle-outline" size={15} color={colors.textSecondary} />
      <Text style={styles.apercuTexte}>{texte}</Text>
    </View>
  );
}

/** « Les plus joués » : les jeux classés par nombre de parties de la communauté (chiffres fictifs pour l'instant). */
export function PlusJoues({ lignes, couvertures, meilleursScores, onJouer }: { lignes: readonly LigneJeu<JeuDef>[]; couvertures: Readonly<Record<string, Artwork | undefined>>; meilleursScores: Readonly<Record<string, number>>; onJouer: (j: JeuDef) => void }) {
  return (
    <View style={styles.bloc}>
      <Apercu texte="Aperçu : ces nombres de parties sont fictifs, en attendant les vrais chiffres de la communauté." />
      {lignes.map(({ rang, jeu, parties }) => {
        const cover = couvertures[jeu.id];
        const meilleur = meilleursScores[jeu.id];
        return (
          <Pressable key={jeu.id} style={styles.ligne} onPress={() => onJouer(jeu)} accessibilityRole="button" accessibilityLabel={`${rang}. ${jeu.titre}`}>
            <Text style={styles.rang}>{rang}</Text>
            <View style={styles.vignette}>{cover ? <ArtworkCover artwork={cover} width={200} /> : null}</View>
            <View style={styles.ligneTexte}>
              <Text style={styles.ligneTitre} numberOfLines={1}>
                {jeu.titre}
              </Text>
              <Text style={styles.ligneSous} numberOfLines={1}>
                {espacerMilliers(parties)} parties
              </Text>
              <Text style={styles.ligneSous} numberOfLines={1}>
                {meilleur ? `Votre meilleur score : ${meilleur}` : 'Pas encore joué'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          </Pressable>
        );
      })}
    </View>
  );
}

interface ProgressionProps {
  niveau: number;
  titre: string;
  xpDansNiveau: number;
  xpPourSuivant: number;
  parties: number;
  serie: number;
  jeuxDifferents: number;
}

/** « Classements » : votre progression, votre meilleur score par jeu et le classement des joueurs (fictif pour l'instant). */
export function Classements({ progression, joueurs, scores }: { progression: ProgressionProps; joueurs: readonly JoueurClasse[]; scores: readonly { id: string; titre: string; meilleur?: number }[] }) {
  const p = progression;
  return (
    <View style={styles.bloc}>
      <View style={styles.carte}>
        <Text style={styles.progNiveau}>Niveau {p.niveau}</Text>
        <Text style={styles.progTitre}>{p.titre}</Text>
        <View style={styles.xpPiste}>
          <View style={[styles.xpRemplissage, { width: `${(p.xpDansNiveau / p.xpPourSuivant) * 100}%` }]} />
        </View>
        <Text style={styles.xpTexte}>
          {p.xpDansNiveau} / {p.xpPourSuivant} XP
        </Text>
        <View style={styles.statsRow}>
          <Stat valeur={p.parties} label="Parties jouées" />
          <Stat valeur={p.serie} label="Série actuelle" />
          <Stat valeur={p.jeuxDifferents} label="Jeux différents" />
        </View>
      </View>

      <Text style={styles.titreSection}>Vos meilleurs scores</Text>
      <View style={styles.carte}>
        {scores.map((s, i) => (
          <View key={s.id} style={[styles.scoreLigne, i > 0 && styles.separateur]}>
            <Text style={styles.scoreTitre} numberOfLines={1}>
              {s.titre}
            </Text>
            <Text style={styles.scoreValeur}>{s.meilleur ? s.meilleur : '—'}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.titreSection}>Classement des joueurs</Text>
      <Apercu texte="Aperçu : les autres joueurs sont fictifs, en attendant les comptes et les contacts." />
      <View style={styles.carte}>
        {joueurs.map((j, i) => (
          <View key={j.id} style={[styles.scoreLigne, i > 0 && styles.separateur, j.moi && styles.moi]}>
            <Text style={styles.rangJoueur}>{j.rang}</Text>
            <View style={[styles.rond, { backgroundColor: j.couleur }]}>
              <Text style={styles.rondTexte}>{j.prenom.charAt(0)}</Text>
            </View>
            <Text style={[styles.scoreTitre, j.moi && styles.scoreTitreMoi]} numberOfLines={1}>
              {j.prenom}
            </Text>
            <Text style={styles.scoreValeur}>{espacerMilliers(j.xp)} pts</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Stat({ valeur, label }: { valeur: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValeur}>{valeur}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bloc: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32 },
  apercu: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  apercuTexte: { flex: 1, fontFamily: fonts.ui, fontSize: 12, lineHeight: 16, color: colors.textSecondary },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  rang: { width: 22, textAlign: 'center', fontFamily: fonts.display, fontSize: 22, color: colors.accent },
  vignette: { width: 64, height: 64, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.border },
  ligneTexte: { flex: 1 },
  ligneTitre: { fontFamily: fonts.display, fontSize: 19, color: colors.textPrimary },
  ligneSous: { fontFamily: fonts.ui, fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  titreSection: { fontFamily: fonts.display, fontSize: 24, color: colors.textPrimary, marginTop: 26, marginBottom: 12 },
  carte: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 18 },
  progNiveau: { fontFamily: fonts.display, fontSize: 26, color: colors.textPrimary },
  progTitre: { fontFamily: fonts.ui, fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  xpPiste: { height: 6, backgroundColor: colors.border, borderRadius: 3, marginTop: 14, overflow: 'hidden' },
  xpRemplissage: { height: '100%', backgroundColor: colors.accent },
  xpTexte: { fontFamily: fonts.uiMedium, fontSize: 11, color: colors.textSecondary, marginTop: 6 },
  statsRow: { flexDirection: 'row', marginTop: 16, gap: 8 },
  stat: { flex: 1, backgroundColor: colors.background, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  statValeur: { fontFamily: fonts.display, fontSize: 22, color: colors.textPrimary },
  statLabel: { fontFamily: fonts.ui, fontSize: 10, color: colors.textSecondary, marginTop: 2, textAlign: 'center' },
  scoreLigne: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  separateur: { borderTopWidth: 1, borderTopColor: colors.border },
  moi: { backgroundColor: colors.stone, marginHorizontal: -18, paddingHorizontal: 18 },
  scoreTitre: { flex: 1, fontFamily: fonts.uiMedium, fontSize: 15, color: colors.textPrimary },
  scoreTitreMoi: { fontFamily: fonts.uiSemiBold },
  scoreValeur: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.textPrimary },
  rangJoueur: { width: 20, textAlign: 'center', fontFamily: fonts.display, fontSize: 18, color: colors.accent },
  rond: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  rondTexte: { fontFamily: fonts.uiSemiBold, fontSize: 14, color: '#FFFFFF' },
});
