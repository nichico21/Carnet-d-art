import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { ContenusProfil as Repartition, verbeConsomme } from '../../veille/contenusProfil';
import { ContenuVeille, TYPE_VEILLE_COLORS, TYPE_VEILLE_LABELS } from '../../types/veille';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { TuilesContenus } from './BlocsProfil';

type Volet = 'enregistres' | 'consommes';

/**
 * L'onglet « Mes contenus » : la synthèse À lire / À écouter / À regarder,
 * puis deux volets, « Enregistrés » (à faire) et « Consommés » (déjà lus, écoutés ou vus).
 */
export function ContenusProfil({ repartition, onBasculerConsomme }: { repartition: Repartition; onBasculerConsomme: (idContenu: string) => void }) {
  const [volet, setVolet] = useState<Volet>('enregistres');
  const liste = volet === 'enregistres' ? repartition.enregistres : repartition.consommes;

  return (
    <View>
      <TuilesContenus contenus={repartition.aFaire} />

      <View style={styles.volets}>
        <BoutonVolet libelle="Enregistrés" nombre={repartition.enregistres.length} actif={volet === 'enregistres'} onPress={() => setVolet('enregistres')} />
        <BoutonVolet libelle="Consommés" nombre={repartition.consommes.length} actif={volet === 'consommes'} onPress={() => setVolet('consommes')} />
      </View>

      {liste.length === 0 ? (
        <Text style={styles.vide}>
          {volet === 'enregistres' ? "Les contenus que tu enregistres depuis leur fiche apparaîtront ici, jusqu'à ce que tu les aies lus, écoutés ou vus." : "Marque un contenu comme lu, écouté ou vu avec le bouton à droite de sa ligne : il viendra se ranger ici."}
        </Text>
      ) : (
        <View style={styles.liste}>
          {liste.map((c) => (
            <LigneContenu key={c.id} contenu={c} consomme={volet === 'consommes'} onBasculer={() => onBasculerConsomme(c.id)} />
          ))}
        </View>
      )}
    </View>
  );
}

function BoutonVolet({ libelle, nombre, actif, onPress }: { libelle: string; nombre: number; actif: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.volet, actif && styles.voletActif]} onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: actif }}>
      <Text style={[styles.voletTexte, actif && styles.voletTexteActif]}>
        {libelle} · {nombre}
      </Text>
    </Pressable>
  );
}

function LigneContenu({ contenu, consomme, onBasculer }: { contenu: ContenuVeille; consomme: boolean; onBasculer: () => void }) {
  const couleur = TYPE_VEILLE_COLORS[contenu.type];
  const verbe = verbeConsomme(contenu.type);
  const meta = [TYPE_VEILLE_LABELS[contenu.type], contenu.source, contenu.duree].filter(Boolean).join(' · ');
  return (
    <View style={styles.ligne}>
      <Pressable style={styles.ligneCorps} onPress={() => void Linking.openURL(contenu.url).catch(() => {})} accessibilityRole="link" accessibilityLabel={`Ouvrir : ${contenu.titre}`}>
        <View style={styles.vignette}>{contenu.imageUrl ? <Image source={{ uri: contenu.imageUrl }} style={styles.vignetteImage} contentFit="cover" cachePolicy="memory-disk" /> : <Ionicons name="document-text-outline" size={22} color={colors.textSecondary} />}</View>
        <View style={styles.textes}>
          <Text style={styles.titre} numberOfLines={2}>
            {contenu.titre}
          </Text>
          <Text style={[styles.meta, { color: couleur }]} numberOfLines={1}>
            {meta}
          </Text>
        </View>
      </Pressable>
      <Pressable
        style={[styles.coche, consomme && styles.cocheActive]}
        onPress={onBasculer}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={consomme ? `Remettre à faire : ${contenu.titre}` : `Marquer comme ${verbe} : ${contenu.titre}`}
      >
        <Ionicons name={consomme ? 'arrow-undo-outline' : 'checkmark'} size={20} color={consomme ? colors.textSecondary : colors.accent} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  volets: { flexDirection: 'row', gap: 8, marginTop: 18, paddingHorizontal: 20 },
  volet: { flex: 1, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.stone },
  voletActif: { backgroundColor: colors.accent },
  voletTexte: { fontFamily: fonts.uiSemiBold, fontSize: 14, color: colors.textPrimary },
  voletTexteActif: { color: '#FFFFFF' },
  vide: { marginTop: 16, paddingHorizontal: 20, fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  liste: { marginTop: 14, paddingHorizontal: 20, gap: 12 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ligneCorps: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  vignette: { width: 76, height: 56, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.stone, alignItems: 'center', justifyContent: 'center' },
  vignetteImage: { width: 76, height: 56 },
  textes: { flex: 1 },
  titre: { fontFamily: fonts.uiSemiBold, fontSize: 14, lineHeight: 18, color: colors.textPrimary },
  meta: { marginTop: 3, fontFamily: fonts.uiMedium, fontSize: 12 },
  coche: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.surface },
  cocheActive: { borderColor: colors.border },
});
