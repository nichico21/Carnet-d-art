import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { oeuvreDeRepli } from '../../artistes/artistes';
import { OeuvreRecente, ProfilVue, VilleDeCoeur } from '../../profil/profil';
import { Artiste } from '../../types/artiste';
import { Artwork } from '../../types/artwork';
import { TYPE_VEILLE_COLORS } from '../../types/veille';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { ArtworkCover } from '../ArtworkCover';
import { PortraitArtiste } from '../artistes/PortraitArtiste';

const OR = '#F2B84B';

/** Phrase d'invitation affichée quand une rubrique est encore vide. */
export function RubriqueVide({ texte }: { texte: string }) {
  return <Text style={styles.vide}>{texte}</Text>;
}

// ---------- artistes favoris ----------

export function RangeeArtistes({ artistes, parId, onPress }: { artistes: readonly Artiste[]; parId: ReadonlyMap<string, Artwork>; onPress: (a: Artiste) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rangeeFixe} contentContainerStyle={styles.rangee}>
      {artistes.map((a) => (
        <Pressable key={a.id} onPress={() => onPress(a)} style={styles.artiste} accessibilityRole="button" accessibilityLabel={a.nom}>
          <View style={styles.rond72}>
            <PortraitArtiste nom={a.nom} imageUrl={a.imageUrl} oeuvre={oeuvreDeRepli(a, parId)} width={300} />
          </View>
          <Text style={styles.artisteNom} numberOfLines={2}>
            {a.nom}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

// ---------- dernières œuvres ajoutées ----------

function Etoiles({ note }: { note: number }) {
  return (
    <View style={styles.etoilesBloc}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Ionicons key={i} name={note >= i ? 'star' : note >= i - 0.5 ? 'star-half' : 'star-outline'} size={11} color={OR} />
      ))}
      <Text style={styles.noteTexte}>{note.toFixed(1).replace('.', ',')}</Text>
    </View>
  );
}

export function RangeeOeuvres({ oeuvres, onPress }: { oeuvres: readonly OeuvreRecente[]; onPress: (o: Artwork) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rangeeFixe} contentContainerStyle={styles.rangee}>
      {oeuvres.map(({ oeuvre, note }) => (
        <Pressable key={oeuvre.id} onPress={() => onPress(oeuvre)} style={styles.oeuvre} accessibilityRole="button" accessibilityLabel={oeuvre.titre}>
          <View style={styles.oeuvreImage}>
            <ArtworkCover artwork={oeuvre} width={600} />
            {note > 0 ? <Etoiles note={note} /> : null}
          </View>
          <Text style={styles.oeuvreTitre} numberOfLines={2}>
            {oeuvre.titre}
          </Text>
          <Text style={styles.oeuvreMeta} numberOfLines={1}>
            {oeuvre.artiste}
          </Text>
          <Text style={styles.oeuvreMeta} numberOfLines={1}>
            {oeuvre.lieuConservation}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

// ---------- contenus enregistrés ----------

function Tuile({ icone, libelle, nombre, unite, couleur }: { icone: 'headset-outline' | 'play-circle-outline' | 'book-outline'; libelle: string; nombre: number; unite: string; couleur: string }) {
  return (
    <View style={[styles.tuile, { backgroundColor: `${couleur}14` }]}>
      <Ionicons name={icone} size={22} color={couleur} />
      <Text style={[styles.tuileLibelle, { color: couleur }]}>{libelle}</Text>
      <Text style={styles.tuileNombre}>{nombre}</Text>
      <Text style={styles.tuileUnite}>{unite}</Text>
    </View>
  );
}

export function TuilesContenus({ contenus }: { contenus: ProfilVue['contenus'] }) {
  const pluriel = (n: number, mot: string) => (n > 1 ? `${mot}s` : mot);
  return (
    <View style={styles.tuiles}>
      <Tuile icone="headset-outline" libelle="À écouter" nombre={contenus.aEcouter} unite={pluriel(contenus.aEcouter, 'contenu')} couleur={TYPE_VEILLE_COLORS.podcast} />
      <Tuile icone="play-circle-outline" libelle="À regarder" nombre={contenus.aRegarder} unite={pluriel(contenus.aRegarder, 'contenu')} couleur={TYPE_VEILLE_COLORS.documentaire} />
      <Tuile icone="book-outline" libelle="À lire" nombre={contenus.aLire} unite={pluriel(contenus.aLire, 'article')} couleur={TYPE_VEILLE_COLORS.article} />
    </View>
  );
}

// ---------- villes de cœur ----------

export function RangeeVilles({ villes, enPlus }: { villes: readonly VilleDeCoeur[]; enPlus: number }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rangeeFixe} contentContainerStyle={styles.rangee}>
      {villes.map((v) => (
        <View key={v.ville} style={styles.ville}>
          <View style={styles.rond64}>
            {v.illustration ? (
              <ArtworkCover artwork={v.illustration} width={300} />
            ) : (
              <View style={styles.villeVide}>
                <Ionicons name="location-outline" size={24} color={colors.textSecondary} />
              </View>
            )}
          </View>
          <Text style={styles.villeNom} numberOfLines={1}>
            {v.ville}
          </Text>
        </View>
      ))}
      {enPlus > 0 ? (
        <View style={styles.ville}>
          <View style={[styles.rond64, styles.villeVide]}>
            <Text style={styles.villeEnPlus}>+{enPlus}</Text>
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}

// ---------- à propos ----------

export function APropos({ tags, citation }: { tags: readonly string[]; citation: string }) {
  return (
    <View style={styles.aPropos}>
      {tags.length > 0 ? (
        <View style={styles.tags}>
          {tags.map((t) => (
            <View key={t} style={styles.tag}>
              <Text style={styles.tagTexte}>{t}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {citation ? (
        <View style={styles.citation}>
          <Text style={styles.guillemet}>“</Text>
          <Text style={styles.citationTexte}>{citation}</Text>
        </View>
      ) : null}
    </View>
  );
}

// ---------- jeux ----------

export function BlocJeux({ jeux }: { jeux: ProfilVue['jeux'] }) {
  const pourcent = Math.max(0, Math.min(100, Math.round((jeux.xpDansNiveau / jeux.xpPourSuivant) * 100)));
  return (
    <View style={styles.jeux}>
      <View style={styles.jeuxEntete}>
        <Text style={styles.jeuxNiveau}>Niveau {jeux.niveau}</Text>
        <Text style={styles.jeuxTitre}>{jeux.titre}</Text>
      </View>
      <View style={styles.barre}>
        <View style={[styles.barreRemplie, { width: `${pourcent}%` }]} />
      </View>
      <Text style={styles.jeuxXp}>
        {jeux.xpDansNiveau} / {jeux.xpPourSuivant} points pour le niveau suivant
      </Text>
      <View style={styles.jeuxStats}>
        <View style={styles.jeuxStat}>
          <Ionicons name="flame-outline" size={18} color={colors.accent} />
          <Text style={styles.jeuxStatTexte}>
            {jeux.serie} {jeux.serie > 1 ? 'jours' : 'jour'} d'affilée
          </Text>
        </View>
        <Text style={styles.jeuxStatTexte}>
          {jeux.parties} {jeux.parties > 1 ? 'parties' : 'partie'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  vide: { marginHorizontal: 20, fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  rangeeFixe: { flexGrow: 0 },
  rangee: { paddingHorizontal: 20, gap: 14, alignItems: 'flex-start' },

  artiste: { width: 80, alignItems: 'center' },
  rond72: { width: 72, height: 72, borderRadius: 36, overflow: 'hidden', backgroundColor: colors.stone },
  artisteNom: { marginTop: 6, fontFamily: fonts.ui, fontSize: 12, lineHeight: 15, textAlign: 'center', color: colors.textPrimary },

  oeuvre: { width: 168 },
  oeuvreImage: { width: 168, height: 150, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.stone },
  etoilesBloc: { position: 'absolute', left: 8, bottom: 8, flexDirection: 'row', alignItems: 'center', gap: 1, paddingHorizontal: 7, paddingVertical: 4, borderRadius: 10, backgroundColor: 'rgba(23,21,19,0.55)' },
  noteTexte: { marginLeft: 4, fontFamily: fonts.uiSemiBold, fontSize: 11, color: '#FFFFFF' },
  oeuvreTitre: { marginTop: 8, fontFamily: fonts.uiSemiBold, fontSize: 13, lineHeight: 17, color: colors.textPrimary },
  oeuvreMeta: { marginTop: 1, fontFamily: fonts.ui, fontSize: 12, color: colors.textSecondary },

  tuiles: { flexDirection: 'row', gap: 10, paddingHorizontal: 20 },
  tuile: { flex: 1, padding: 14, borderRadius: 16 },
  tuileLibelle: { marginTop: 8, fontFamily: fonts.uiMedium, fontSize: 12 },
  tuileNombre: { marginTop: 6, fontFamily: fonts.display, fontSize: 32, lineHeight: 34, color: colors.textPrimary },
  tuileUnite: { fontFamily: fonts.ui, fontSize: 12, color: colors.textSecondary },

  ville: { width: 72, alignItems: 'center' },
  rond64: { width: 64, height: 64, borderRadius: 32, overflow: 'hidden', backgroundColor: colors.stone },
  villeVide: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.stone },
  villeNom: { marginTop: 6, fontFamily: fonts.ui, fontSize: 12, color: colors.textPrimary },
  villeEnPlus: { fontFamily: fonts.uiSemiBold, fontSize: 16, color: colors.textSecondary },

  aPropos: { marginHorizontal: 20, padding: 16, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.stone },
  tagTexte: { fontFamily: fonts.ui, fontSize: 13, color: colors.textPrimary },
  citation: { flexDirection: 'row', gap: 10, marginTop: 16 },
  guillemet: { fontFamily: fonts.display, fontSize: 44, lineHeight: 44, color: colors.accent },
  citationTexte: { flex: 1, paddingTop: 6, fontFamily: fonts.displayRegular, fontSize: 18, lineHeight: 24, color: colors.textPrimary },

  jeux: { marginHorizontal: 20, padding: 16, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  jeuxEntete: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  jeuxNiveau: { fontFamily: fonts.display, fontSize: 24, color: colors.textPrimary },
  jeuxTitre: { fontFamily: fonts.uiSemiBold, fontSize: 13, color: colors.accent },
  barre: { height: 8, marginTop: 12, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.stone },
  barreRemplie: { height: 8, borderRadius: 4, backgroundColor: colors.accent },
  jeuxXp: { marginTop: 6, fontFamily: fonts.ui, fontSize: 12, color: colors.textSecondary },
  jeuxStats: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 },
  jeuxStat: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  jeuxStatTexte: { fontFamily: fonts.uiMedium, fontSize: 13, color: colors.textPrimary },
});
