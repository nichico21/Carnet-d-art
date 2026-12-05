import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MODE_DEMO, PROFILS_DEMO, PublicationDemo, construireFilDemo, libelleIlYa } from '../../demo/actualites';
import { ARTWORKS } from '../../data/artworks.generated';
import { formaterDate } from '../../store/contributionsCore';
import { Artwork } from '../../types/artwork';
import { Visite } from '../../visites/visites';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { ArtworkCover } from '../ArtworkCover';

type Volet = 'contacts' | 'publications';

/**
 * L'onglet « Actualités » : « Mes contacts » (le fil des autres utilisateurs, fictif pour l'instant)
 * et « Mes publications » (ce que tu pourras partager : tes avis de visite, déjà réels).
 */
export function ActualitesProfil({ visites, onOuvrirOeuvre, onOuvrirVisite }: { visites: readonly Visite[]; onOuvrirOeuvre: (o: Artwork) => void; onOuvrirVisite: (idVisite: string) => void }) {
  const [volet, setVolet] = useState<Volet>('contacts');
  return (
    <View>
      <View style={styles.volets}>
        <BoutonVolet libelle="Mes contacts" actif={volet === 'contacts'} onPress={() => setVolet('contacts')} />
        <BoutonVolet libelle="Mes publications" actif={volet === 'publications'} onPress={() => setVolet('publications')} />
      </View>
      {volet === 'contacts' ? <FilContacts onOuvrirOeuvre={onOuvrirOeuvre} /> : <MesPublications visites={visites} onOuvrirVisite={onOuvrirVisite} />}
    </View>
  );
}

function BoutonVolet({ libelle, actif, onPress }: { libelle: string; actif: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.volet, actif && styles.voletActif]} onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: actif }}>
      <Text style={[styles.voletTexte, actif && styles.voletTexteActif]}>{libelle}</Text>
    </Pressable>
  );
}

// ───────────────────────────── Mes contacts ─────────────────────────────

function FilContacts({ onOuvrirOeuvre }: { onOuvrirOeuvre: (o: Artwork) => void }) {
  const fil = useMemo(() => (MODE_DEMO ? construireFilDemo(ARTWORKS) : []), []);
  if (fil.length === 0) return <Text style={styles.vide}>Les actualités de tes contacts (leurs visites, leurs photos, leurs découvertes) apparaîtront ici.</Text>;
  return (
    <View>
      <View style={styles.apercu}>
        <Ionicons name="information-circle-outline" size={18} color={colors.textSecondary} />
        <Text style={styles.apercuTexte}>Aperçu : ces actualités et ces personnes sont fictives.</Text>
      </View>
      <View style={styles.fil}>
        {fil.map((p) => (
          <CartePublication key={p.id} publication={p} onOuvrirOeuvre={onOuvrirOeuvre} />
        ))}
      </View>
    </View>
  );
}

function Avatar({ prenom, couleur }: { prenom: string; couleur: string }) {
  return (
    <View style={[styles.avatar, { backgroundColor: couleur }]}>
      <Text style={styles.avatarTexte}>{prenom.charAt(0)}</Text>
    </View>
  );
}

const ACTION: Record<PublicationDemo['type'], string> = { visite: 'a partagé une visite', photo: 'a partagé une photo', decouverte: 'a fait une découverte' };

function CartePublication({ publication: p, onOuvrirOeuvre }: { publication: PublicationDemo; onOuvrirOeuvre: (o: Artwork) => void }) {
  const auteur = PROFILS_DEMO.find((x) => x.id === p.auteurId);
  const [aime, setAime] = useState(false);
  const oeuvre = p.type === 'visite' ? p.illustration : p.oeuvre;

  return (
    <View style={styles.carte}>
      <View style={styles.enteteCarte}>
        <Avatar prenom={auteur?.prenom ?? '?'} couleur={auteur?.couleur ?? colors.stone} />
        <View style={styles.enteteTextes}>
          <Text style={styles.auteur} numberOfLines={1}>
            {auteur?.prenom ?? 'Quelqu\'un'} <Text style={styles.action}>{ACTION[p.type]}</Text>
          </Text>
          <Text style={styles.quand}>{libelleIlYa(p.ilYaMinutes)}</Text>
        </View>
      </View>

      <Pressable onPress={() => onOuvrirOeuvre(oeuvre)} accessibilityRole="button" accessibilityLabel={`Voir ${oeuvre.titre}`}>
        <View style={[styles.media, p.type === 'photo' ? styles.mediaPhoto : styles.mediaPaysage]}>
          <ArtworkCover artwork={oeuvre} width={800} />
          {p.type === 'visite' ? (
            <View style={styles.pastillePhotos}>
              <Ionicons name="images-outline" size={14} color="#FFFFFF" />
              <Text style={styles.pastilleTexte}>{p.nbPhotos}</Text>
            </View>
          ) : null}
        </View>
      </Pressable>

      {p.type === 'visite' ? (
        <View style={styles.legende}>
          <Text style={styles.legendeTitre} numberOfLines={2}>
            {p.titre}
          </Text>
          <Text style={styles.legendeDetail} numberOfLines={1}>
            {formaterDate(p.dateVisite)} · {p.lieu}
          </Text>
        </View>
      ) : p.type === 'photo' ? (
        <View style={styles.legende}>
          <Text style={styles.legendeDetail} numberOfLines={1}>
            <Ionicons name="location-outline" size={13} color={colors.textSecondary} /> {p.lieu}
          </Text>
        </View>
      ) : (
        <View style={styles.legende}>
          <Text style={styles.legendeTitre} numberOfLines={2}>
            {p.oeuvre.titre}
          </Text>
          <Text style={styles.legendeDetail} numberOfLines={1}>
            {p.oeuvre.artiste}
          </Text>
        </View>
      )}

      {p.commentaire ? <Text style={styles.commentaire}>{p.commentaire}</Text> : null}

      <View style={styles.actions}>
        <Pressable style={styles.action2} onPress={() => setAime((a) => !a)} hitSlop={8} accessibilityRole="button" accessibilityLabel={aime ? "Je n'aime plus" : "J'aime"}>
          <Ionicons name={aime ? 'heart' : 'heart-outline'} size={22} color={aime ? colors.negative : colors.textPrimary} />
          <Text style={styles.compte}>{p.aimes + (aime ? 1 : 0)}</Text>
        </Pressable>
        <View style={styles.action2}>
          <Ionicons name="chatbubble-outline" size={20} color={colors.textPrimary} />
          <Text style={styles.compte}>{p.commentaires}</Text>
        </View>
      </View>
    </View>
  );
}

// ───────────────────────────── Mes publications ─────────────────────────────

function MesPublications({ visites, onOuvrirVisite }: { visites: readonly Visite[]; onOuvrirVisite: (idVisite: string) => void }) {
  const avis = visites.filter((v) => v.avis.note > 0 || v.avis.commentaire);
  if (avis.length === 0) return <Text style={styles.vide}>Tes avis sur tes visites (étoiles et commentaire) apparaîtront ici, prêts à être partagés avec les autres.</Text>;
  return (
    <View style={styles.fil}>
      {avis.map((v) => (
        <Pressable key={v.id} style={styles.carte} onPress={() => onOuvrirVisite(v.id)} accessibilityRole="button" accessibilityLabel={`Ouvrir la visite : ${v.titre}`}>
          <View style={styles.legende}>
            <Text style={styles.legendeTitre} numberOfLines={2}>
              {v.titre}
            </Text>
            <Text style={styles.legendeDetail} numberOfLines={1}>
              {[formaterDate(v.date), v.lieu].filter(Boolean).join(' · ')}
            </Text>
          </View>
          {v.avis.note > 0 ? (
            <View style={styles.etoiles}>
              {[1, 2, 3, 4, 5].map((i) => (
                <Ionicons key={i} name={v.avis.note >= i ? 'star' : 'star-outline'} size={18} color="#F2B84B" />
              ))}
            </View>
          ) : null}
          {v.avis.commentaire ? <Text style={styles.commentaire}>{v.avis.commentaire}</Text> : null}
          <View style={styles.statut}>
            <Ionicons name="lock-closed-outline" size={14} color={colors.textSecondary} />
            <Text style={styles.statutTexte}>Pas encore partagé</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  volets: { flexDirection: 'row', gap: 8, marginTop: 4, paddingHorizontal: 20 },
  volet: { flex: 1, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.stone },
  voletActif: { backgroundColor: colors.accent },
  voletTexte: { fontFamily: fonts.uiSemiBold, fontSize: 14, color: colors.textPrimary },
  voletTexteActif: { color: '#FFFFFF' },
  vide: { marginTop: 16, paddingHorizontal: 20, fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  apercu: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, marginHorizontal: 20, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, backgroundColor: colors.stone },
  apercuTexte: { flex: 1, fontFamily: fonts.ui, fontSize: 13, color: colors.textSecondary },
  fil: { marginTop: 16, gap: 16, paddingHorizontal: 20 },
  carte: { padding: 14, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  enteteCarte: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  avatarTexte: { fontFamily: fonts.uiSemiBold, fontSize: 17, color: '#FFFFFF' },
  enteteTextes: { flex: 1 },
  auteur: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.textPrimary },
  action: { fontFamily: fonts.ui, color: colors.textSecondary },
  quand: { marginTop: 1, fontFamily: fonts.ui, fontSize: 12, color: colors.textSecondary },
  media: { marginTop: 12, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.stone },
  mediaPaysage: { height: 170 },
  mediaPhoto: { height: 280 },
  pastillePhotos: { position: 'absolute', right: 10, bottom: 10, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, height: 26, borderRadius: 13, backgroundColor: 'rgba(0,0,0,0.55)' },
  pastilleTexte: { fontFamily: fonts.uiSemiBold, fontSize: 12, color: '#FFFFFF' },
  legende: { marginTop: 10 },
  legendeTitre: { fontFamily: fonts.uiSemiBold, fontSize: 16, lineHeight: 21, color: colors.textPrimary },
  legendeDetail: { marginTop: 2, fontFamily: fonts.ui, fontSize: 13, color: colors.textSecondary },
  commentaire: { marginTop: 8, fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, color: colors.textPrimary },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: 12 },
  action2: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  compte: { fontFamily: fonts.uiMedium, fontSize: 13, color: colors.textPrimary },
  etoiles: { flexDirection: 'row', gap: 2, marginTop: 8 },
  statut: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  statutTexte: { fontFamily: fonts.ui, fontSize: 12, color: colors.textSecondary },
});
