#!/usr/bin/env node
/**
 * Rubriques de la Veille culturelle : Œuvres, Artistes, Mouvements, Musées, Actualités, Divers.
 *
 *   node scripts/veille-rubriques.mjs installer [--ecrire]    crée le vocabulaire « rubriques_veille », ajoute le champ
 *                                                             « rubrique » à veille.fields.json et à chaque fiche
 *   node scripts/veille-rubriques.mjs migrer [--ecrire]       passe les fiches et le vocabulaire des anciens noms de
 *                                                             rubriques (Articles dédiés à…, Actualités et autres) aux nouveaux
 *   node scripts/veille-rubriques.mjs lister                  rubrique actuelle et suggestion de chaque fiche
 *   node scripts/veille-rubriques.mjs suggerer [--ecrire] [--inclure-autres]
 *                                                             renseigne les fiches SANS rubrique d'après la suggestion ;
 *                                                             avec --inclure-autres, fait aussi passer de « Divers » à
 *                                                             une rubrique précise quand la suggestion en trouve une
 *   node scripts/veille-rubriques.mjs definir <id> "<rubrique>"   fixe la rubrique d'une fiche (valeur du vocabulaire)
 *
 * Sans --ecrire, installer, migrer et suggerer simulent : rien n'est modifié. Une rubrique précise (Œuvres, Artistes,
 * Mouvements, Musées, Actualités) n'est jamais écrasée par « suggerer ». La suggestion suit cet ordre : une seule œuvre
 * liée ou une œuvre du catalogue citée dans le titre (Œuvres) ; les champs artistes, mouvements puis museesIds de la
 * fiche ; un artiste, un mouvement puis un musée cités dans le titre et les mots-clés ; sinon « Divers ». « Actualités »
 * n'est jamais suggérée : elle se décide à la main.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const RUBRIQUES = ['Œuvres', 'Artistes', 'Mouvements', 'Musées', 'Actualités', 'Divers'];
const [R_OEUVRES, R_ARTISTES, R_MOUVEMENTS, R_MUSEES, , R_DIVERS] = RUBRIQUES;
export const NOM_VOCABULAIRE = 'rubriques_veille';
export const CHAMP_RUBRIQUE = { nom: 'rubrique', type: 'vocabulaire', vocabulaire: NOM_VOCABULAIRE, obligatoire: false, source: 'curation' };

/** Les noms d'avant et la rubrique qui les remplace. */
export const ANCIENNES_RUBRIQUES = {
  'Articles dédiés à un artiste': R_ARTISTES,
  'Articles dédiés à un mouvement': R_MOUVEMENTS,
  'Actualités et autres': R_DIVERS,
};

const PARTICULES = new Set(['de', 'du', 'des', 'da', 'di', 'del', 'della', 'van', 'von', 'der', 'den', 'le', 'la', 'el', 'al', 'af', 'ibn', 'ter', 'ten']);

// ---------- emplacements ----------

export function chemins(racine) {
  const catalog = path.join(racine, 'catalog');
  return {
    veille: path.join(catalog, 'veille'),
    artworks: path.join(catalog, 'artworks'),
    vocabulaires: path.join(catalog, 'vocabularies'),
    champs: path.join(catalog, 'fields', 'veille.fields.json'),
    vocabulaire: path.join(catalog, 'vocabularies', `${NOM_VOCABULAIRE}.json`),
    mouvements: path.join(catalog, 'vocabularies', 'mouvements.json'),
    musees: path.join(catalog, 'musees'),
  };
}

const lireJson = (chemin) => JSON.parse(fs.readFileSync(chemin, 'utf-8'));
const ecrireJson = (chemin, valeur) => fs.writeFileSync(chemin, `${JSON.stringify(valeur, null, 2)}\n`, 'utf-8');

function fichesVeille(racine) {
  const { veille } = chemins(racine);
  if (!fs.existsSync(veille)) return [];
  return fs.readdirSync(veille).filter((f) => f.endsWith('.json')).sort().map((f) => ({ fichier: path.join(veille, f), fiche: lireJson(path.join(veille, f)) }));
}

// ---------- reconnaissance dans un texte ----------

/** Minuscules, sans accents, apostrophes unifiées. */
export function normaliser(texte) {
  return String(texte ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’`]/g, "'");
}

const echapper = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Vrai si `mot` (déjà normalisé) apparaît dans `texte` (déjà normalisé) comme mot entier. */
export function contientMot(texte, mot) {
  if (!mot) return false;
  return new RegExp(`(^|[^a-z0-9])${echapper(mot)}([^a-z0-9]|$)`).test(texte);
}

/** Nom de famille : « Vincent van Gogh » -> « van Gogh », « Hilma af Klint » -> « af Klint ». */
export function nomDeFamille(nom) {
  const mots = String(nom).trim().split(/\s+/).filter(Boolean);
  if (mots.length <= 1) return mots[0] ?? '';
  let debut = mots.length - 1;
  while (debut > 1 && PARTICULES.has(mots[debut - 1].toLowerCase())) debut--;
  return mots.slice(debut).join(' ');
}

/** Formes sous lesquelles un artiste peut être cité : son nom entier, et son nom de famille s'il est assez long (4 lettres). */
export function formesDArtiste(nom) {
  const formes = new Set([normaliser(nom)]);
  const famille = normaliser(nomDeFamille(nom));
  const sansParticule = famille.split(' ').filter((m) => !PARTICULES.has(m)).join(' ');
  if (sansParticule.replace(/ /g, '').length >= 4) { formes.add(famille); formes.add(sansParticule); }
  return [...formes].filter(Boolean);
}

/** Formes d'un mouvement : « Nabis » reconnaît aussi « nabi », « Impressionnisme » reconnaît « impressionniste(s) ». */
export function formesDeMouvement(nom) {
  const base = normaliser(nom);
  const formes = new Set([base]);
  if (base.endsWith('s') && base.length > 4) formes.add(base.slice(0, -1));
  if (base.endsWith('isme')) { formes.add(`${base.slice(0, -4)}iste`); formes.add(`${base.slice(0, -4)}istes`); }
  return [...formes];
}

/** Les artistes cités dans un texte (noms d'artistes du catalogue). */
export function artistesCites(texteNormalise, artistes) {
  return artistes.filter((nom) => formesDArtiste(nom).some((f) => contientMot(texteNormalise, f)));
}

export function mouvementsCites(texteNormalise, mouvements) {
  return mouvements.filter((nom) => formesDeMouvement(nom).some((f) => contientMot(texteNormalise, f)));
}

/** Mots trop courants pour reconnaître un musée à son nom raccourci (« Musée national » ne doit pas reconnaître « national »). */
const MOTS_COURANTS_DE_MUSEE = new Set(['national', 'nationale', 'beaux-arts', 'art', 'arts', 'moderne', 'contemporain', 'histoire', 'musee', 'collection', 'fondation', 'centre', 'galerie']);

/**
 * Formes sous lesquelles un musée peut être cité : son nom entier (« Musée d'Orsay »), et son nom raccourci sans « Musée de / du / d' »
 * ni article (« Orsay », « Orangerie ») s'il fait au moins 5 lettres et n'est pas un mot courant.
 */
export function formesDeMusee(nom) {
  const complet = normaliser(nom);
  const formes = new Set([complet]);
  const court = complet
    .replace(/^(musee|fondation|galerie|centre)\s+(national(e)?\s+)?(de la |de l'|de |du |des |d')?\s*/, '')
    .replace(/^(l'|la |le |les )/, '')
    .trim();
  if (court && court !== complet && court.replace(/[^a-z]/g, '').length >= 5 && !MOTS_COURANTS_DE_MUSEE.has(court)) formes.add(court);
  return [...formes].filter(Boolean);
}

export function museesCites(texteNormalise, musees) {
  return musees.filter((nom) => formesDeMusee(nom).some((f) => contientMot(texteNormalise, f)));
}

/** Débuts de titres trop courants pour reconnaître une œuvre dans un texte (« Autoportrait », « Paysage… ») : seule une citation entre guillemets compte. */
const TITRES_GENERIQUES = ['autoportrait', 'portrait', 'paysage', 'nature morte', 'etude', 'sans titre', 'composition', 'marine', 'vue de'];
const estGenerique = (titreNormalise) => TITRES_GENERIQUES.some((g) => titreNormalise === g || titreNormalise.startsWith(`${g} `));

/**
 * Les œuvres du catalogue citées dans le titre d'un contenu : celles qui y figurent entre guillemets (même brèves,
 * « Caïn »), ou dont le titre fait au moins 12 caractères, n'est pas un titre courant et apparaît tel quel
 * (« La Jeune Fille à la perle »).
 */
export function oeuvresCitees(titreContenu, titresCatalogue) {
  const texte = normaliser(titreContenu);
  const citations = [...String(titreContenu).matchAll(/[«“"]\s*([^»”"]{3,80}?)\s*[»”"]/g)].map((m) => normaliser(m[1]));
  return titresCatalogue.filter((titre) => {
    const t = normaliser(titre);
    if (!t) return false;
    if (citations.includes(t)) return true;
    return t.length >= 12 && !estGenerique(t) && contientMot(texte, t);
  });
}

/**
 * La rubrique suggérée pour une fiche et sa raison.
 * Ordre : une seule œuvre liée, ou une œuvre du catalogue citée dans le titre (Œuvres) ; champ artistes ; champ mouvements ;
 * un artiste cité dans le titre ou les mots-clés ; un mouvement cité ; un musée cité ; sinon « Divers » (« Actualités » ne se suggère pas).
 */
export function suggererRubrique(fiche, { artistes = [], mouvements = [], oeuvres = [], musees = [] } = {}) {
  if (Array.isArray(fiche.oeuvresLiees) && fiche.oeuvresLiees.length === 1) return { rubrique: R_OEUVRES, raison: `une œuvre liée : ${fiche.oeuvresLiees[0]}` };
  const o = oeuvresCitees(fiche.titre, oeuvres);
  if (o.length > 0) return { rubrique: R_OEUVRES, raison: `titre : ${o[0]}` };
  if (Array.isArray(fiche.artistes) && fiche.artistes.length > 0) return { rubrique: R_ARTISTES, raison: `champ artistes : ${fiche.artistes[0]}` };
  if (Array.isArray(fiche.mouvements) && fiche.mouvements.length > 0) return { rubrique: R_MOUVEMENTS, raison: `champ mouvements : ${fiche.mouvements[0]}` };
  if (Array.isArray(fiche.museesIds) && fiche.museesIds.length > 0) return { rubrique: R_MUSEES, raison: `champ museesIds : ${fiche.museesIds[0]}` };
  const texte = normaliser([fiche.titre, ...(Array.isArray(fiche.motsCles) ? fiche.motsCles : [])].join(' | '));
  const a = artistesCites(texte, artistes);
  if (a.length > 0) return { rubrique: R_ARTISTES, raison: `titre : ${a[0]}` };
  const m = mouvementsCites(texte, mouvements);
  if (m.length > 0) return { rubrique: R_MOUVEMENTS, raison: `titre : ${m[0]}` };
  const mu = museesCites(texte, musees);
  if (mu.length > 0) return { rubrique: R_MUSEES, raison: `titre : ${mu[0]}` };
  return { rubrique: R_DIVERS, raison: 'rien de reconnu' };
}

// ---------- sources de noms ----------

function fichesDOeuvres(racine) {
  const { artworks } = chemins(racine);
  if (!fs.existsSync(artworks)) return [];
  const liste = [];
  for (const f of fs.readdirSync(artworks).filter((x) => x.endsWith('.json'))) {
    try { liste.push(lireJson(path.join(artworks, f))); } catch { /* fiche illisible : ignorée */ }
  }
  return liste;
}

/** Artistes du catalogue : les noms écrits dans les fiches d'œuvres (sauf inconnus et codes). */
export function artistesDuCatalogue(racine) {
  const noms = new Set();
  for (const { artiste: nom } of fichesDOeuvres(racine)) {
    if (typeof nom === 'string' && nom.trim() && !/^Q\d+/.test(nom) && nom !== 'Artiste inconnu' && !nom.includes('(à corriger)') && !/^https?:/.test(nom)) noms.add(nom.trim());
  }
  return [...noms].sort((a, b) => a.localeCompare(b, 'fr'));
}

/** Titres des œuvres du catalogue (sauf titres vides ou codes Wikidata). */
export function titresDOeuvres(racine) {
  const titres = new Set();
  for (const { titre } of fichesDOeuvres(racine)) {
    if (typeof titre === 'string' && titre.trim() && !/^Q\d+/.test(titre.trim())) titres.add(titre.trim());
  }
  return [...titres];
}

/** Noms des musées du catalogue (fiches de scripts/catalog/musees/). */
export function museesDuCatalogue(racine) {
  const { musees } = chemins(racine);
  if (!fs.existsSync(musees)) return [];
  const noms = new Set();
  for (const f of fs.readdirSync(musees).filter((x) => x.endsWith('.json'))) {
    try {
      const nom = lireJson(path.join(musees, f)).nom;
      if (typeof nom === 'string' && nom.trim()) noms.add(nom.trim());
    } catch { /* fiche illisible : ignorée */ }
  }
  return [...noms].sort((a, b) => a.localeCompare(b, 'fr'));
}

export function mouvementsDuVocabulaire(racine) {
  const { mouvements } = chemins(racine);
  return fs.existsSync(mouvements) ? lireJson(mouvements) : [];
}

// ---------- commandes ----------

/** Ajoute le champ à la définition en gardant la mise en forme du fichier (un champ par ligne). */
export function ajouterChampAuTexte(texte) {
  const donnees = JSON.parse(texte);
  if (donnees.champs.some((c) => c.nom === CHAMP_RUBRIQUE.nom)) return { texte, ajoute: false };
  const fin = texte.lastIndexOf(']');
  let dernier = fin - 1;
  while (/\s/.test(texte[dernier])) dernier--;
  const ligne = `{ "nom": "${CHAMP_RUBRIQUE.nom}", "type": "${CHAMP_RUBRIQUE.type}", "vocabulaire": "${CHAMP_RUBRIQUE.vocabulaire}", "obligatoire": false, "source": "${CHAMP_RUBRIQUE.source}" }`;
  const nouveau = `${texte.slice(0, dernier + 1)},\n    ${ligne}${texte.slice(dernier + 1)}`;
  JSON.parse(nouveau); // vérifie que le résultat est toujours valide
  return { texte: nouveau, ajoute: true };
}

export function installer(racine, ecrire) {
  const c = chemins(racine);
  const bilan = { vocabulaire: 'existe déjà', champ: 'existe déjà', fiches: 0 };
  if (!fs.existsSync(c.vocabulaire)) {
    bilan.vocabulaire = 'à créer';
    if (ecrire) { fs.mkdirSync(c.vocabulaires, { recursive: true }); ecrireJson(c.vocabulaire, RUBRIQUES); }
  }
  if (!fs.existsSync(c.champs)) throw new Error(`Définition des champs introuvable : ${c.champs}`);
  const texte = fs.readFileSync(c.champs, 'utf-8');
  const { texte: nouveau, ajoute } = ajouterChampAuTexte(texte);
  if (ajoute) { bilan.champ = 'à ajouter'; if (ecrire) fs.writeFileSync(c.champs, nouveau, 'utf-8'); }
  for (const { fichier, fiche } of fichesVeille(racine)) {
    if (Object.prototype.hasOwnProperty.call(fiche, 'rubrique')) continue;
    bilan.fiches += 1;
    if (ecrire) ecrireJson(fichier, { ...fiche, rubrique: null });
  }
  return bilan;
}

/** Passe le vocabulaire et les fiches des anciens noms de rubriques aux nouveaux ; une valeur inconnue est signalée et laissée. */
export function migrer(racine, ecrire) {
  const c = chemins(racine);
  const bilan = { vocabulaire: 'à jour', fiches: {}, inconnues: [] };
  const existant = fs.existsSync(c.vocabulaire) ? lireJson(c.vocabulaire) : null;
  if (JSON.stringify(existant) !== JSON.stringify(RUBRIQUES)) {
    bilan.vocabulaire = existant ? 'à remplacer' : 'à créer';
    if (ecrire) { fs.mkdirSync(c.vocabulaires, { recursive: true }); ecrireJson(c.vocabulaire, RUBRIQUES); }
  }
  for (const { fichier, fiche } of fichesVeille(racine)) {
    const valeur = fiche.rubrique;
    if (!valeur || RUBRIQUES.includes(valeur)) continue;
    const nouvelle = ANCIENNES_RUBRIQUES[valeur];
    if (!nouvelle) { bilan.inconnues.push({ id: fiche.id, valeur }); continue; }
    const cle = `${valeur} → ${nouvelle}`;
    bilan.fiches[cle] = (bilan.fiches[cle] ?? 0) + 1;
    if (ecrire) ecrireJson(fichier, { ...fiche, rubrique: nouvelle });
  }
  return bilan;
}

export function planSuggestions(racine) {
  const contexte = { artistes: artistesDuCatalogue(racine), mouvements: mouvementsDuVocabulaire(racine), oeuvres: titresDOeuvres(racine), musees: museesDuCatalogue(racine) };
  return fichesVeille(racine).map(({ fichier, fiche }) => ({ fichier, fiche, actuelle: fiche.rubrique ?? null, suggestion: suggererRubrique(fiche, contexte) }));
}

/** Les fiches que « suggerer » modifierait : celles sans rubrique, et avec inclureAutres celles à passer de « Divers » à une rubrique précise (« Actualités », choisie à la main, n'est jamais touchée). */
export function aChanger(plan, { inclureAutres = false } = {}) {
  return plan.filter(({ actuelle, suggestion }) => {
    if (!actuelle) return true;
    return inclureAutres && actuelle === R_DIVERS && suggestion.rubrique !== R_DIVERS;
  });
}

export function appliquerSuggestions(racine, options = {}) {
  const lot = aChanger(planSuggestions(racine), options);
  for (const { fichier, fiche, suggestion } of lot) ecrireJson(fichier, { ...fiche, rubrique: suggestion.rubrique });
  return lot.length;
}

export function definir(racine, id, valeur) {
  const c = chemins(racine);
  if (!fs.existsSync(c.vocabulaire)) throw new Error("Le vocabulaire n'existe pas encore : lance d'abord « installer --ecrire ».");
  const autorisees = lireJson(c.vocabulaire);
  if (!autorisees.includes(valeur)) throw new Error(`« ${valeur} » n'est pas une rubrique. Valeurs possibles : ${autorisees.join(' · ')}`);
  const cible = fichesVeille(racine).find(({ fiche }) => fiche.id === id);
  if (!cible) throw new Error(`Aucune fiche de veille « ${id} ».`);
  ecrireJson(cible.fichier, { ...cible.fiche, rubrique: valeur });
}

function main() {
  const [commande, ...args] = process.argv.slice(2);
  const ecrire = args.includes('--ecrire');
  const racine = __dirname;
  try {
    if (commande === 'installer') {
      const b = installer(racine, ecrire);
      console.log(`Vocabulaire « ${NOM_VOCABULAIRE} » : ${b.vocabulaire}`);
      console.log(`Champ « rubrique » dans veille.fields.json : ${b.champ}`);
      console.log(`Fiches à compléter (rubrique: null) : ${b.fiches}`);
      console.log(ecrire ? '\n✓ Installé. Étape suivante : node scripts/veille-rubriques.mjs lister' : '\nSimulation : relance avec --ecrire pour appliquer.');
    } else if (commande === 'migrer') {
      const b = migrer(racine, ecrire);
      console.log(`Vocabulaire « ${NOM_VOCABULAIRE} » : ${b.vocabulaire}`);
      const lignes = Object.entries(b.fiches);
      if (lignes.length === 0) console.log('Fiches à migrer : aucune');
      for (const [cle, n] of lignes) console.log(`  ${cle} : ${n} fiche(s)`);
      for (const { id, valeur } of b.inconnues) console.log(`  ⚠ ${id} : valeur inconnue « ${valeur} », laissée telle quelle (à corriger avec « definir »)`);
      console.log(ecrire ? '\n✓ Migré. Étape suivante : node scripts/veille-rubriques.mjs lister' : '\nSimulation : relance avec --ecrire pour appliquer.');
    } else if (commande === 'lister') {
      for (const { fiche, actuelle, suggestion } of planSuggestions(racine)) {
        console.log(`${String(fiche.id).slice(0, 44).padEnd(46)} ${(actuelle ?? '—').padEnd(22)} ${suggestion ? `→ ${suggestion.rubrique} (${suggestion.raison})` : ''}`);
      }
    } else if (commande === 'suggerer') {
      const inclureAutres = args.includes('--inclure-autres');
      const lot = aChanger(planSuggestions(racine), { inclureAutres });
      if (!ecrire) {
        for (const { fiche, actuelle, suggestion } of lot) console.log(`${String(fiche.id).slice(0, 44).padEnd(46)} ${(actuelle ?? '—').padEnd(22)} → ${suggestion.rubrique} (${suggestion.raison})`);
        console.log(`\nSimulation : ${lot.length} fiche(s) à renseigner. Relance avec --ecrire pour appliquer.`);
      } else {
        console.log(`✓ ${appliquerSuggestions(racine, { inclureAutres })} fiche(s) renseignée(s). Étape suivante : node scripts/build-veille-data.mjs`);
      }
    } else if (commande === 'definir') {
      const [id, valeur] = args.filter((a) => !a.startsWith('--'));
      if (!id || !valeur) throw new Error('Usage : definir <id> "<rubrique>"');
      definir(racine, id, valeur);
      console.log(`✓ ${id} : ${valeur}`);
    } else {
      console.log('Commandes : installer [--ecrire] · migrer [--ecrire] · lister · suggerer [--ecrire] [--inclure-autres] · definir <id> "<rubrique>"');
    }
  } catch (e) {
    console.error(`✕ ${e.message}`);
    process.exit(1);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
