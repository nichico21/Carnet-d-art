#!/usr/bin/env node
/**
 * Analyse les images des fiches d'œuvres : proportions, luminosité, saturation, couleurs dominantes.
 * Le résultat est écrit dans chaque fiche (scripts/catalog/artworks/*.json), champ "analyse".
 * Aucune clé d'API : le calcul se fait ici, sur une miniature.
 *
 *   node scripts/analyser-images.mjs                 → analyse les fiches qui n'ont pas encore de champ "analyse"
 *   node scripts/analyser-images.mjs --limite 20     → seulement 20 fiches (pour essayer)
 *   node scripts/analyser-images.mjs --refaire       → recalcule aussi les fiches déjà analysées
 *   node scripts/analyser-images.mjs --essai         → montre ce qui serait fait, sans rien écrire
 *   node scripts/analyser-images.mjs --lot test1     → seulement les œuvres du lot scripts/qualif/test1.lot.txt
 *
 * Il se relance sans risque : on peut l'interrompre (Ctrl+C) et le reprendre plus tard.
 * Prérequis, une seule fois :  npm install --save-dev sharp
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VERSION_ANALYSE, analyserPixels, rapport, urlMiniature } from './lib-analyse.mjs';
import { lireLot } from './lib-qualif.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (nom) => { const i = args.indexOf(nom); return i >= 0 ? args[i + 1] : null; };
const DOSSIER = option('--dossier') ?? path.join(__dirname, 'catalog', 'artworks');
const LIMITE = option('--limite') ? Number(option('--limite')) : Infinity;
const REFAIRE = args.includes('--refaire');
const NOM_LOT = option('--lot');
const LOT = NOM_LOT ? new Set(lireLot(fs.readFileSync(path.join(__dirname, 'qualif', `${NOM_LOT}.lot.txt`), 'utf-8'))) : null;
const ESSAI = args.includes('--essai');
const SIMULTANES = 3;
const PAUSE_ENTRE_APPELS_MS = Number(process.env.ANALYSE_PAUSE_MS ?? 250);
const AGENT = 'CarnetDArt/1.0 (projet personnel; analyse des couleurs des miniatures)';

let sharp;
try {
  sharp = (await import('sharp')).default;
} catch {
  console.error('Le module "sharp" est absent. Lance une fois :  npm install --save-dev sharp   puis relance ce script.');
  process.exit(1);
}

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

async function telecharger(url) {
  let derniereErreur;
  for (let essai = 0; essai < 4; essai++) {
    try {
      const rep = await fetch(url, { headers: { 'User-Agent': AGENT }, redirect: 'follow', signal: AbortSignal.timeout(30000) });
      if (rep.ok) return Buffer.from(await rep.arrayBuffer());
      derniereErreur = new Error(`HTTP ${rep.status}`);
      if (rep.status !== 429 && rep.status < 500) break; // 404 etc. : inutile de réessayer
      await attendre(2000 * (essai + 1));
    } catch (e) {
      derniereErreur = e;
      await attendre(1500 * (essai + 1));
    }
  }
  throw derniereErreur;
}

async function analyserFiche(fiche) {
  const url = urlMiniature(fiche.image, 400);
  const brut = await telecharger(url);
  const meta = await sharp(brut).metadata();
  const { data, info } = await sharp(brut).resize(160, 160, { fit: 'inside', kernel: 'nearest' }).removeAlpha().toColorspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const stats = analyserPixels(data, info.width * info.height);
  return {
    version: VERSION_ANALYSE,
    ratio: rapport(meta.width, meta.height),
    luminosite: stats.luminosite,
    contraste: stats.contraste,
    saturation: stats.saturation,
    dominante: stats.dominante,
    couleurs: stats.couleurs,
  };
}

const fichiers = fs.readdirSync(DOSSIER).filter((f) => f.endsWith('.json'));
const aFaire = [];
for (const f of fichiers) {
  if (aFaire.length >= LIMITE) break;
  if (LOT && !LOT.has(f.slice(0, -5))) continue;
  const chemin = path.join(DOSSIER, f);
  try {
    const brut = fs.readFileSync(chemin, 'utf-8');
    const fiche = JSON.parse(brut);
    if (!fiche.image) continue;
    if (!REFAIRE && fiche.analyse?.version === VERSION_ANALYSE) continue;
    aFaire.push({ chemin, fiche, finDeLigne: brut.endsWith('\n') });
  } catch {
    console.warn(`⚠ Fiche illisible, ignorée : ${f}`);
  }
}
console.log(`${fichiers.length} fiches, ${aFaire.length} à analyser${ESSAI ? ' (essai : rien ne sera écrit)' : ''}.`);
if (ESSAI || aFaire.length === 0) process.exit(0);

let fait = 0, echecs = 0, suivant = 0;
const echecsListe = [];
async function ouvrier() {
  while (suivant < aFaire.length) {
    const element = aFaire[suivant++];
    try {
      element.fiche.analyse = await analyserFiche(element.fiche);
      fs.writeFileSync(element.chemin, JSON.stringify(element.fiche, null, 2) + (element.finDeLigne ? '\n' : ''), 'utf-8');
      fait++;
    } catch (e) {
      echecs++;
      echecsListe.push(`${element.fiche.id} (${e.message})`);
    }
    const total = fait + echecs;
    if (total % 25 === 0 || total === aFaire.length) console.log(`  ${total}/${aFaire.length} — ${fait} analysées, ${echecs} en échec`);
    await attendre(PAUSE_ENTRE_APPELS_MS);
  }
}
await Promise.all(Array.from({ length: SIMULTANES }, ouvrier));

console.log(`\nTerminé : ${fait} analysée(s), ${echecs} en échec.`);
if (echecsListe.length) {
  console.log('En échec (relance le script plus tard pour réessayer) :');
  for (const l of echecsListe.slice(0, 20)) console.log('  - ' + l);
  if (echecsListe.length > 20) console.log(`  … et ${echecsListe.length - 20} autres`);
}
console.log('Ensuite : node scripts/build-app-data.mjs pour transmettre ces données à l\'appli.');
