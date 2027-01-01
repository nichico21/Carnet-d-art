import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { indexerOeuvres } from '../../artistes/artistes';
import { MODE_DEMO, construireFilDemo } from '../../demo/actualites';
import { ARTWORKS } from '../../data/artworks.generated';
import { PhotoPublication } from '../../publications/publications';
import { formaterDate } from '../../store/contributionsCore';
import { useProfilLocal } from '../../store/profilStore';
import { uriPhoto } from '../../visites/photos';
import { Visite, toutesLesPhotos } from '../../visites/visites';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { CarrouselPhotos } from '../publications/CarrouselPhotos';
import { CartePublication } from '../publications/CartePublication';
import { EntetePublication } from '../publications/EntetePublication';

type Volet = 'contacts' | 'publications';

/**
 * L'onglet « Actualités » : « Mes contacts » (le fil des autres utilisateurs, fictif pour l'instant)
 * et « Mes publications » (ce que tu pourras partager : tes avis de visite, déjà réels).
 */
export function ActualitesProfil({ visites, onOuvrirVisite }: { visites: readonly Visite[]; onOuvrirVisite: (idVisite: string) => void }) {
  const [volet, setVolet] = useState<Volet>('contacts');
  return (
    <View>
      <View style={styles.volets}>
        <BoutonVolet libelle="Mes contacts" actif={volet === 'contacts'} onPress={() => setVolet('contacts')} />
        <BoutonVolet libelle="Mes publications" actif={volet === 'publications'} onPress={() => setVolet('publications')} />
      </View>
      {volet === 'contacts' ? <FilContacts /> : <MesPublications visites={visites} onOuvrirVisite={onOuvrirVisite} />}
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

function FilContacts() {
  const fil = useMemo(() => (MODE_DEMO ? construireFilDemo(indexerOeuvres(ARTWORKS)) : []), []);
  if (fil.length === 0) return <Text style={styles.vide}>Les actualités de tes contacts (leurs visites, leurs photos, leurs découvertes) apparaîtront ici.</Text>;
  return (
    <View>
      <Text style={styles.vide}>Aperçu : ces publications et ces personnes sont fictives.</Text>
      <View style={styles.fil}>
        {fil.map((p) => (
          <CartePublication key={p.id} publication={p} />
        ))}
      </View>
    </View>
  );
}

// ───────────────────────────── Mes publications ─────────────────────────────

function MesPublications({ visites, onOuvrirVisite }: { visites: readonly Visite[]; onOuvrirVisite: (idVisite: string) => void }) {
  const { infos, photo } = useProfilLocal();
  const avis = visites.filter((v) => v.avis.note > 0 || v.avis.commentaire);
  if (avis.length === 0) return <Text style={styles.vide}>Tes avis sur tes visites (étoiles et commentaire) apparaîtront ici, prêts à être partagés avec les autres.</Text>;
  const nom = infos.nom || 'Moi';
  return (
    <View style={styles.fil}>
      {avis.map((v) => {
        const photos = photosDeLaVisite(v);
        return (
          <View key={v.id} style={styles.publication}>
            <EntetePublication auteur={{ nom, photo }} lieu={v.lieu} />
            {photos.length > 0 ? <CarrouselPhotos photos={photos} /> : null}
            <Pressable style={styles.textes} onPress={() => onOuvrirVisite(v.id)} accessibilityRole="button" accessibilityLabel={`Ouvrir la visite : ${v.titre}`}>
              {v.avis.note > 0 ? (
                <View style={styles.etoiles}>
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Ionicons key={i} name={v.avis.note >= i ? 'star' : 'star-outline'} size={18} color="#F2B84B" />
                  ))}
                </View>
              ) : null}
              <Text style={styles.titre}>{v.titre}</Text>
              {v.avis.commentaire ? (
                <Text style={styles.legende}>
                  <Text style={styles.auteur}>{nom}</Text> {v.avis.commentaire}
                </Text>
              ) : null}
              <View style={styles.statut}>
                <Ionicons name="lock-closed-outline" size={13} color={colors.textSecondary} />
                <Text style={styles.statutTexte}>{formaterDate(v.date)} · Pas encore partagé</Text>
              </View>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

/** Les photos prises pendant la visite ; à défaut, l'image de l'exposition. */
function photosDeLaVisite(v: Visite): PhotoPublication[] {
  const photos = toutesLesPhotos(v).map((p) => ({ id: p.id, uri: uriPhoto(p.fichier), ratio: p.largeur && p.hauteur ? p.largeur / p.hauteur : undefined }));
  return photos.length === 0 && v.imageUrl ? [{ id: 'exposition', uri: v.imageUrl }] : photos;
}

const styles = StyleSheet.create({
  volets: { flexDirection: 'row', gap: 8, marginTop: 4, paddingHorizontal: 20 },
  volet: { flex: 1, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.stone },
  voletActif: { backgroundColor: colors.accent },
  voletTexte: { fontFamily: fonts.uiSemiBold, fontSize: 14, color: colors.textPrimary },
  voletTexteActif: { color: '#FFFFFF' },
  vide: { marginTop: 16, paddingHorizontal: 20, fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  fil: { marginTop: 10 },
  publication: { marginBottom: 22 },
  textes: { paddingHorizontal: 14, paddingTop: 10, gap: 4 },
  etoiles: { flexDirection: 'row', gap: 2 },
  titre: { fontFamily: fonts.uiSemiBold, fontSize: 14, lineHeight: 20, color: colors.textPrimary },
  legende: { fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, color: colors.textPrimary },
  auteur: { fontFamily: fonts.uiSemiBold },
  statut: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statutTexte: { fontFamily: fonts.ui, fontSize: 12, color: colors.textSecondary },
});
