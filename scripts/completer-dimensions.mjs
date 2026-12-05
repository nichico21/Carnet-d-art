#!/usr/bin/env node
// Complète les dimensions des œuvres à partir de Wikidata : hauteur (P2048) et largeur (P2049), converties en centimètres
// et écrites au format « hauteur × largeur cm », celui que la grille du catalogue attend.
//
//   node scripts/completer-dimensions.mjs                  simulation : interroge Wikidata, raconte, n'écrit rien dans les fiches
//   node scripts/completer-dimensions.mjs --ecrire         écrit les dimensions trouvées (seulement les cas sûrs)
//   node scripts/completer-dimensions.mjs --verifier       compare les dimensions déjà saisies à celles de Wikidata (lecture seule)
//
// Options : --ids Q1,Q2   --limite 50   --rafraichir (ignore la mémoire des réponses)
// Ce qui est ambigu (plusieurs valeurs différentes), incomplet (une seule mesure), sans unité ou invraisemblable n'est JAMAIS écrit :
// la liste de ces œuvres, avec la raison, est enregistrée dans « dimensions-restantes.txt » pour que tu les saisisses à la main.
// Wikimedia demande un contact dans l'en-tête des requêtes :  export CARNET_UA="CarnetDArt/1.0 (ton.email@exemple.fr)"

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RACINE_DEFAUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://www.wikidata.org/w/api.php';
const TAILLE_LOT = 50; // maximum accepté par l'API pour une requête anonyme
const UA_DEFAUT = 'CarnetDArt/1.0 (assisted cataloguing; personal project)';

/** Facteur de conversion vers le centimètre, d'après l'identifiant Wikidata de l'unité. */
const UNITES_CM = {
  Q174728: 1, // centimètre
  Q11573: 100, // mètre
  Q174789: 0.1, // millimètre
  Q218593: 2.54, // pouce
  Q3710: 30.48, // pied
};
/** Une mesure hors de cette plage, ou un rapport plus grand que celui-ci entre les deux côtés, est jugé invraisemblable. */
const MESURE_MIN_CM = 1;
const MESURE_MAX_CM = 3000;
const RAPPORT_MAX = 8;

// ───────────────────────────── Fonctions pures ─────────────────────────────

/** Facteur vers le centimètre pour une adresse d'unité Wikidata (« …/entity/Q11573 »), ou null (sans unité ou inconnue). */
export function facteurCm(unite) {
  const m = /\/(Q\d+)$/.exec(String(unite ?? ''));
  return m && UNITES_CM[m[1]] !== undefined ? UNITES_CM[m[1]] : null;
}

const arrondi1 = (x) => Math.round(x * 10) / 10;

/**
 * Les mesures en centimètres d'une propriété (hauteur ou largeur) : les valeurs rejetées ou ignorées ne comptent pas.
 * On écarte les mesures désapprouvées, et celles qui portent sur une partie de l'œuvre (le cadre, par exemple).
 * Si certaines mesures sont de rang « préféré », elles seules comptent. `sansUnite` compte les mesures dont l'unité est inconnue.
 */
export function mesuresCm(claims, propriete) {
  const retenues = (claims?.[propriete] ?? []).filter((s) => s?.rank !== 'deprecated' && !s?.qualifiers?.P518);
  const preferees = retenues.filter((s) => s.rank === 'preferred');
  const valeurs = [];
  let sansUnite = 0;
  for (const s of preferees.length ? preferees : retenues) {
    const v = s?.mainsnak?.datavalue?.value;
    if (!v) continue;
    const facteur = facteurCm(v.unit);
    const montant = parseFloat(v.amount);
    if (facteur === null || !Number.isFinite(montant)) { sansUnite++; continue; }
    valeurs.push(arrondi1(montant * facteur));
  }
  return { valeurs: [...new Set(valeurs)], sansUnite };
}

/** « 84.1 × 152.4 cm » : hauteur puis largeur, un point pour les décimales, sans « .0 » inutile. */
export const formaterDimensions = (hauteur, largeur) => `${hauteur} × ${largeur} cm`;

/**
 * Ce que Wikidata dit des dimensions d'une entité : { statut, hauteur?, largeur?, detail? }.
 * Statuts : ok, absent (ni hauteur ni largeur), incomplet (une seule), ambigu (plusieurs valeurs), unite (unité inconnue), suspect.
 */
export function dimensionsDepuis(entite) {
  const claims = entite?.claims ?? {};
  const h = mesuresCm(claims, 'P2048');
  const l = mesuresCm(claims, 'P2049');
  const aucune = !(claims.P2048?.length) && !(claims.P2049?.length);
  if (aucune) return { statut: 'absent' };
  if (h.valeurs.length > 1 || l.valeurs.length > 1) {
    return { statut: 'ambigu', detail: `hauteur ${h.valeurs.join(' / ') || '?'} · largeur ${l.valeurs.join(' / ') || '?'}` };
  }
  if (!h.valeurs.length || !l.valeurs.length) {
    if (h.sansUnite || l.sansUnite) return { statut: 'unite', detail: 'mesure sans unité ou avec une unité inconnue' };
    return { statut: 'incomplet', detail: h.valeurs.length ? `hauteur ${h.valeurs[0]} seulement` : `largeur ${l.valeurs[0]} seulement` };
  }
  const hauteur = h.valeurs[0];
  const largeur = l.valeurs[0];
  const [petit, grand] = [Math.min(hauteur, largeur), Math.max(hauteur, largeur)];
  if (petit < MESURE_MIN_CM || grand > MESURE_MAX_CM || grand / petit > RAPPORT_MAX) {
    return { statut: 'suspect', hauteur, largeur, detail: `${formaterDimensions(hauteur, largeur)} paraît invraisemblable` };
  }
  return { statut: 'ok', hauteur, largeur };
}

export function urlRequete(ids) {
  return `${API}?action=wbgetentities&format=json&props=claims&ids=${encodeURIComponent(ids.join('|'))}`;
}

/** Les entités de la réponse, retrouvées par l'identifiant demandé (même si l'élément a été fusionné vers un autre). */
export function lireReponse(ids, json) {
  const entites = json?.entities ?? {};
  const parIdentifiant = new Map();
  for (const e of Object.values(entites)) {
    if (!e || e.missing !== undefined) continue;
    if (e.id) parIdentifiant.set(e.id, e);
    if (e.redirects?.from) parIdentifiant.set(e.redirects.from, e);
  }
  return new Map(ids.map((id) => [id, parIdentifiant.get(id) ?? null]));
}

/** Rapport entre deux textes de dimensions (même ordre hauteur × largeur) : l'écart relatif maximal, ou null. */
export function ecartRelatif(a, b) {
  const lire = (t) => { const m = /(\d+(?:[.,]\d+)?)\s*[×xX*]\s*(\d+(?:[.,]\d+)?)/.exec(t ?? ''); return m ? [parseFloat(m[1].replace(',', '.')), parseFloat(m[2].replace(',', '.'))] : null; };
  const x = lire(a);
  const y = lire(b);
  if (!x || !y || !(x[0] > 0) || !(x[1] > 0)) return null;
  return Math.max(Math.abs(x[0] - y[0]) / y[0], Math.abs(x[1] - y[1]) / y[1]);
}

// ───────────────────────────── Outils ─────────────────────────────

function lireArgs(argv) {
  const BOOLEENS = new Set(['ecrire', 'verifier', 'rafraichir', 'aide']);
  const opt = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) continue;
    const cle = argv[i].slice(2);
    const suiv = argv[i + 1];
    if (!BOOLEENS.has(cle) && suiv !== undefined && !suiv.startsWith('--')) { opt[cle] = suiv; i++; } else opt[cle] = true;
  }
  return opt;
}

async function recuperer(url, { fetchFn, ua, pause }) {
  for (let essai = 0; ; essai++) {
    const rep = await fetchFn(url, { headers: { 'user-agent': ua, accept: 'application/json' } });
    if ((rep.status === 429 || rep.status >= 500) && essai < 3) { await pause(2000 * 2 ** essai); continue; }
    if (!rep.ok) throw new Error(`HTTP ${rep.status}`);
    return rep.json();
  }
}

const lireJSON = (p, defaut) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : defaut);
const ecrireJSON = (p, obj) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(obj, null, 2) + '\n', 'utf8'); };
const vide = (v) => v === undefined || v === null || String(v).trim() === '';

const RAISONS = {
  absent: 'Wikidata ne connaît ni la hauteur ni la largeur',
  incomplet: 'une seule mesure sur Wikidata',
  ambigu: 'plusieurs valeurs différentes sur Wikidata',
  unite: 'mesure sans unité sur Wikidata',
  suspect: 'valeurs invraisemblables sur Wikidata',
  introuvable: 'élément introuvable sur Wikidata',
  'non-demande': 'non interrogée (panne de réseau : relance la commande)',
};

// ───────────────────────────── Programme ─────────────────────────────

export async function main(argv, deps = {}) {
  const opt = lireArgs(argv);
  const log = deps.log ?? ((...a) => console.log(...a));
  if (opt.aide) { log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 12).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); return; }
  const racine = deps.racine ?? RACINE_DEFAUT;
  const fetchFn = deps.fetchFn ?? fetch;
  const pause = deps.pause ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const ua = (deps.env ?? process.env).CARNET_UA || UA_DEFAUT;
  const dossier = path.join(racine, 'scripts', 'catalog', 'artworks');
  const fichierCache = path.join(racine, 'scripts', '.cache-wikidata', 'dimensions.json');
  if (!fs.existsSync(dossier)) throw new Error(`Dossier introuvable : ${dossier}`);

  // 1. Les fiches concernées : sans dimensions (ou, avec --verifier, avec dimensions)
  const filtreIds = opt.ids ? new Set(String(opt.ids).split(',').map((s) => s.trim())) : null;
  let cibles = [];
  let sansIdentifiant = 0;
  let dejaRenseignees = 0;
  for (const f of fs.readdirSync(dossier).filter((x) => x.endsWith('.json')).sort()) {
    const chemin = path.join(dossier, f);
    const fiche = JSON.parse(fs.readFileSync(chemin, 'utf8'));
    if (filtreIds && !filtreIds.has(fiche.id)) continue;
    if (!/^Q\d+$/.test(fiche.id ?? '')) { sansIdentifiant++; continue; }
    const renseignee = !vide(fiche.dimensions);
    if (opt.verifier ? !renseignee : renseignee) { if (renseignee) dejaRenseignees++; continue; }
    cibles.push({ chemin, fiche });
  }
  const limite = Number(opt.limite);
  if (limite > 0) cibles = cibles.slice(0, limite);
  log(opt.verifier
    ? `Vérification : ${cibles.length} fiche(s) avec dimensions à comparer à Wikidata.`
    : `${cibles.length} fiche(s) sans dimensions à interroger (${dejaRenseignees} déjà renseignée(s)${sansIdentifiant ? `, ${sansIdentifiant} sans identifiant Wikidata` : ''}).`);

  // 2. Wikidata, par lots de 50 (la mémoire évite de redemander ce qu'on sait déjà)
  const cache = opt.rafraichir ? {} : lireJSON(fichierCache, {});
  const ids = cibles.map((c) => c.fiche.id).filter((id) => !(id in cache));
  const lots = [];
  for (let i = 0; i < ids.length; i += TAILLE_LOT) lots.push(ids.slice(i, i + TAILLE_LOT));
  let echecsLots = 0;
  for (const [i, lot] of lots.entries()) {
    try {
      const reponse = lireReponse(lot, await recuperer(urlRequete(lot), { fetchFn, ua, pause }));
      for (const [id, entite] of reponse) cache[id] = entite ? dimensionsDepuis(entite) : { statut: 'introuvable' };
      ecrireJSON(fichierCache, cache); // une coupure n'oblige pas à tout refaire
      log(`  lot ${i + 1}/${lots.length} : ${reponse.size} élément(s)`);
    } catch (e) {
      echecsLots++;
      log(`  ✗ lot ${i + 1}/${lots.length} : ${e.message} (repris au prochain passage)`);
    }
    if (i < lots.length - 1) await pause(300);
  }

  // 3. Le verdict par fiche
  const bilan = { ok: [], absent: [], incomplet: [], ambigu: [], unite: [], suspect: [], introuvable: [], 'non-demande': [] };
  for (const c of cibles) {
    const r = cache[c.fiche.id];
    (bilan[r ? r.statut : 'non-demande'] ?? bilan['non-demande']).push({ ...c, resultat: r ?? { statut: 'non-demande' } });
  }

  if (opt.verifier) {
    const ecarts = [];
    for (const c of bilan.ok) {
      const wd = formaterDimensions(c.resultat.hauteur, c.resultat.largeur);
      const e = ecartRelatif(c.fiche.dimensions, wd);
      if (e === null || e > 0.05) ecarts.push({ id: c.fiche.id, titre: c.fiche.titre, fiche: c.fiche.dimensions, wd, e });
    }
    log(`\n${bilan.ok.length} fiche(s) comparables : ${bilan.ok.length - ecarts.length} concordent (à 5 % près), ${ecarts.length} diffèrent.`);
    for (const x of ecarts.slice(0, 15)) log(`  ${x.id.padEnd(10)} ${String(x.titre).slice(0, 34).padEnd(34)} fiche « ${x.fiche} » · Wikidata « ${x.wd} »`);
    if (ecarts.length > 15) log(`  … et ${ecarts.length - 15} autre(s)`);
    log('\nLecture seule : rien n\'a été modifié. Quand ils diffèrent, c\'est souvent une unité (mètres, millimètres) ou un ordre inversé.');
    return;
  }

  // 4. Bilan, écriture, et liste de ce qui reste à saisir à la main
  log(`\n${bilan.ok.length} trouvée(s) et sûre(s) · ${cibles.length - bilan.ok.length} à saisir à la main :`);
  for (const k of ['absent', 'incomplet', 'ambigu', 'unite', 'suspect', 'introuvable', 'non-demande']) {
    if (bilan[k].length) log(`  ${String(bilan[k].length).padStart(4)}  ${RAISONS[k]}`);
  }
  const exemples = [...bilan.ambigu, ...bilan.suspect, ...bilan.incomplet].slice(0, 6);
  if (exemples.length) {
    log('\nQuelques cas particuliers :');
    for (const x of exemples) log(`  ${x.fiche.id.padEnd(10)} ${String(x.fiche.titre).slice(0, 34).padEnd(34)} ${x.resultat.detail}`);
  }

  if (opt.ecrire) {
    for (const c of bilan.ok) {
      c.fiche.dimensions = formaterDimensions(c.resultat.hauteur, c.resultat.largeur);
      ecrireJSON(c.chemin, c.fiche);
    }
    const restantes = cibles.filter((c) => cache[c.fiche.id]?.statut !== 'ok');
    const lignes = restantes.map((c) => `${c.fiche.id}\t${c.fiche.titre}\t${c.fiche.artiste}\t${RAISONS[cache[c.fiche.id]?.statut ?? 'non-demande']}${cache[c.fiche.id]?.detail ? ` (${cache[c.fiche.id].detail})` : ''}`);
    fs.writeFileSync(path.join(racine, 'dimensions-restantes.txt'), lignes.join('\n') + (lignes.length ? '\n' : ''), 'utf8');
    log(`\n✓ Dimensions écrites dans ${bilan.ok.length} fiche(s). Les ${restantes.length} autres sont listées dans dimensions-restantes.txt (identifiant, titre, artiste, raison).`);
    log('Ensuite :  node scripts/build-app-data.mjs   puis   npx tsc --noEmit');
  } else {
    log(`\nSIMULATION : ${bilan.ok.length} fiche(s) recevraient leurs dimensions. Ajoute --ecrire pour les écrire.`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((e) => { console.error(`\nErreur : ${e.message}`); process.exit(1); });
}
