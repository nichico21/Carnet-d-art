#!/usr/bin/env node
/**
 * Utilisé par l'action GitHub « Ajouter les contenus de veille » (.github/workflows/veille.yml).
 * Reçoit le titre et le texte d'un ticket (TITRE, CORPS). Pour chaque ligne exportée par la page « Nouvelle veille » :
 * contrôle la saisie, lit la page du lien (titre, image, description), crée la fiche dans scripts/catalog/veille/
 * (statut « valide ») puis régénère les données de l'appli. Compte rendu dans le fichier RAPPORT.
 * Le texte du ticket est traité comme une donnée : il n'est jamais exécuté.
 *
 * VEILLE_PAGES (essais seulement) : fichier JSON { adresse: html } qui remplace la lecture réelle des pages.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chargerContexte } from './verifier-liens-veille.mjs';
import { chargerChamps, emplacement } from './generate-fiches-veille.mjs';
import { extraireMeta, ficheDepuisSaisie, lireExportVeille, slugifier, verifierSaisie } from './lib-veille-saisie.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DOSSIER_VEILLE = path.join(__dirname, 'catalog', 'veille');
const rapport = process.env.RAPPORT || path.join(__dirname, 'output', 'rapport-veille.txt');
const sortie = process.env.GITHUB_OUTPUT;
const lireJson = (...p) => JSON.parse(fs.readFileSync(path.join(__dirname, ...p), 'utf-8'));

const fin = (texte, ok) => {
  fs.mkdirSync(path.dirname(rapport), { recursive: true });
  fs.writeFileSync(rapport, texte + '\n', 'utf-8');
  if (sortie) fs.appendFileSync(sortie, `ok=${ok ? 1 : 0}\n`);
  console.log(texte);
  process.exit(0);
};

async function lirePage(url) {
  if (process.env.VEILLE_PAGES) {
    const pages = JSON.parse(fs.readFileSync(process.env.VEILLE_PAGES, 'utf-8'));
    if (url in pages) return pages[url];
    throw new Error('page absente des essais');
  }
  const ctrl = new AbortController();
  const minuteur = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36', 'Accept-Language': 'fr-FR,fr;q=0.9' },
    });
    if (!res.ok) throw new Error(`réponse ${res.status}`);
    return (await res.text()).slice(0, 600000);
  } finally {
    clearTimeout(minuteur);
  }
}

const { saisies, erreurs } = lireExportVeille(process.env.CORPS ?? '');
if (saisies.length === 0) fin('✕ Aucun contenu lisible dans le ticket (chaque ligne doit commencer par {). Rien n\'a été ajouté.' + (erreurs.length ? '\n' + erreurs.join('\n') : ''), false);

const champs = chargerChamps();
const manquants = ['rubrique', 'pays', 'lieux'].filter((n) => champs.some((c) => c.nom === n) === false);
if (manquants.length) fin(`✕ veille.fields.json ne contient pas encore : ${manquants.join(', ')}. Lance « node scripts/ajouter-champs-veille.mjs » dans le Codespace, pousse, puis recommence. Rien n'a été ajouté.`, false);

const base = chargerContexte();
const vocab = (nom) => new Set(lireJson('catalog', 'vocabularies', `${nom}.json`));
const ctx = {
  natures: vocab('types_contenu'), rubriques: vocab('rubriques'), mouvements: vocab('mouvements'), pays: vocab('pays'), themes: vocab('themes'),
  artistes: base.artistes, oeuvresIds: base.oeuvresIds, museesIds: base.museesIds,
};

const jour = new Date().toISOString().slice(0, 10);
const lignes = [];
let ajoutees = 0;
for (const s of saisies) {
  const { erreurs: problemes, avertissements } = verifierSaisie(s, ctx);
  if (problemes.length) { lignes.push(`✕ ${s.url}\n   - ${problemes.join('\n   - ')}`); continue; }
  const existante = fs.readdirSync(DOSSIER_VEILLE).filter((f) => f.endsWith('.json')).find((f) => {
    try { return JSON.parse(fs.readFileSync(path.join(DOSSIER_VEILLE, f), 'utf-8')).url === s.url; } catch { return false; }
  });
  if (existante) { lignes.push(`⚠ ${s.url}\n   déjà dans le catalogue (${existante}), non modifié`); continue; }
  let metaPage = { titre: null, imageUrl: null, description: null, datePublication: null };
  let lecture = '';
  try { metaPage = extraireMeta(await lirePage(s.url)); } catch (e) { lecture = e.message; }
  const titre = s.titre?.trim() || metaPage.titre;
  if (!titre) { lignes.push(`✕ ${s.url}\n   titre introuvable${lecture ? ` (${lecture})` : ''} : renseigne le champ « Titre » sur la page et renvoie`); continue; }
  const place = emplacement({ id: slugifier(titre), url: s.url }, [DOSSIER_VEILLE]);
  const fiche = ficheDepuisSaisie({ ...s, titre }, metaPage, place.id, champs, base.artistes, jour);
  fs.writeFileSync(path.join(DOSSIER_VEILLE, `${place.id}.json`), JSON.stringify(fiche, null, 2) + '\n', 'utf-8');
  ajoutees += 1;
  const notes = [...avertissements];
  if (lecture) notes.push(`page illisible (${lecture}) : ni image ni description reprises`);
  else if (!metaPage.imageUrl) notes.push('pas d\'image trouvée sur la page');
  lignes.push(`✓ ${titre}${notes.length ? '\n   - ' + notes.join('\n   - ') : ''}`);
}
if (erreurs.length) lignes.push('Lignes illisibles :\n' + erreurs.join('\n'));

let texte = `${saisies.length} contenu(s) lu(s) dans le ticket : ${ajoutees} ajouté(s).\n\n` + lignes.join('\n');
if (ajoutees > 0) {
  const b = spawnSync(process.execPath, [path.join(__dirname, 'build-veille-data.mjs')], { encoding: 'utf-8', cwd: path.join(__dirname, '..') });
  texte += b.status === 0 ? '\n\n✓ Données de l\'appli régénérées.' : '\n\n⚠ Les fiches sont créées, mais build-veille-data a échoué :\n' + (b.stdout + b.stderr).trim().split('\n').slice(-8).join('\n');
  if (b.status === 0) {
    const p = spawnSync(process.execPath, [path.join(__dirname, 'publier-donnees.mjs')], { encoding: 'utf-8', cwd: path.join(__dirname, '..') });
    texte += p.status === 0 ? '\n✓ Données publiées pour l\'appli (docs/data).' : '\n⚠ Publication des données impossible :\n' + (p.stdout + p.stderr).trim().split('\n').slice(-4).join('\n');
  }
}
fin(texte, ajoutees > 0);
