import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PALETTE_DEPUIS_ANALYSE, champsAPlat, proposer, verifierCaracteristiques } from '../lib-caracteristiques.mjs';
import { COULEURS } from '../lib-analyse.mjs';

const ici = path.dirname(fileURLToPath(import.meta.url));
const DEF = JSON.parse(fs.readFileSync(path.join(ici, '..', 'catalog', 'registres', 'caracteristiques.json'), 'utf-8'));
const a = (luminosite, contraste, couleurs) => ({ luminosite, contraste, couleurs: couleurs.map(([nom, poids]) => ({ nom, poids })) });

test('la définition est cohérente : valeurs uniques, palette alignée sur l\'analyse', () => {
  const plat = champsAPlat(DEF);
  assert.deepEqual(plat.map((c) => c.chemin.join('.')), ['temperature', 'luminosite', 'palette', 'densite', 'composition', 'facture', 'figuration', 'emotions.valence', 'emotions.intensite', 'emotions.types']);
  for (const c of plat) assert.equal(new Set(c.valeurs).size, c.valeurs.length, c.libelle);
  const palette = plat.find((c) => c.chemin[0] === 'palette').valeurs;
  assert.deepEqual(COULEURS.map((n) => PALETTE_DEPUIS_ANALYSE[n]).sort(), [...palette].sort());
  assert.equal(plat.find((c) => c.chemin[1] === 'types').valeurs.length, 11);
});
test('verifierCaracteristiques : conforme, absent, partiel', () => {
  assert.deepEqual(verifierCaracteristiques(undefined, DEF), []);
  assert.deepEqual(verifierCaracteristiques({}, DEF), []);
  assert.deepEqual(verifierCaracteristiques({ temperature: 'Chaude', palette: ['Rouge', 'Noir'], emotions: { valence: 'Positive', types: ['Joie'] } }, DEF), []);
});
test('verifierCaracteristiques : erreurs', () => {
  const p = verifierCaracteristiques({ temperature: 'Tiède', palette: ['Rouge', 'Rouge', 'Bleu', 'Vert'], luminosite: ['Sombre', 'Claire / Plein jour', 'Nocturne'], emotions: { valence: 'Joyeuse', types: 'Joie' }, bidule: 1 }, DEF);
  assert.ok(p.includes('temperature : « Tiède » n\'est pas dans la liste'));
  assert.ok(p.includes('palette : valeur en double'));
  assert.ok(p.includes('palette : 4 valeurs, 3 au plus'));
  assert.ok(p.includes('luminosite : 3 valeurs, 2 au plus'));
  assert.ok(p.includes('emotions.valence : « Joyeuse » n\'est pas dans la liste'));
  assert.ok(p.includes('emotions.types : une liste attendue'));
  assert.ok(p.includes('champ inconnu : « bidule »'));
  assert.deepEqual(verifierCaracteristiques([], DEF), ['« caracteristiques » doit être un objet']);
});
test('proposer : toutes les valeurs proposées appartiennent à la définition', () => {
  const tests = [a(20, 10, [['bleu', 0.7], ['noir', 0.2]]), a(80, 10, [['jaune', 0.5], ['blanc', 0.4]]), a(45, 40, [['rouge', 0.4], ['vert', 0.3]]), a(50, 5, [['gris', 0.9]])];
  for (const t of tests) assert.deepEqual(verifierCaracteristiques(proposer(t, 'x'), DEF), []);
});
test('proposer : température', () => {
  assert.equal(proposer(a(50, 10, [['rouge', 0.5], ['orange', 0.3], ['bleu', 0.1]])).temperature, 'Chaude');
  assert.equal(proposer(a(50, 10, [['bleu', 0.5], ['vert', 0.3], ['orange', 0.1]])).temperature, 'Froide');
  assert.equal(proposer(a(50, 10, [['rouge', 0.3], ['bleu', 0.3]])).temperature, 'Équilibrée');
  assert.equal(proposer(a(50, 10, [['gris', 0.8], ['rouge', 0.06]])).temperature, 'Équilibrée'); // presque sans couleur
});
test('proposer : luminosité (une ou deux valeurs)', () => {
  assert.deepEqual(proposer(a(15, 10, [['marron', 0.6], ['noir', 0.3]]), 'Portrait').luminosite, ['Sombre']);
  assert.deepEqual(proposer(a(15, 10, [['bleu', 0.6], ['noir', 0.3]]), 'Paysage').luminosite, ['Nocturne']);
  assert.deepEqual(proposer(a(15, 10, [['marron', 0.6], ['noir', 0.3]]), 'Clair de lune').luminosite, ['Nocturne']);
  assert.deepEqual(proposer(a(15, 40, [['bleu', 0.6], ['noir', 0.3]]), 'Paysage').luminosite, ['Nocturne']); // nocturne + contrasté : on garde Nocturne seul
  assert.deepEqual(proposer(a(75, 10, [['jaune', 0.5]])).luminosite, ['Claire / Plein jour']);
  assert.deepEqual(proposer(a(75, 40, [['jaune', 0.5]])).luminosite, ['Claire / Plein jour', 'Contrastée']);
  assert.deepEqual(proposer(a(25, 45, [['marron', 0.6]])).luminosite, ['Sombre', 'Contrastée']);
  assert.deepEqual(proposer(a(45, 35, [['rouge', 0.4]])).luminosite, ['Contrastée']);
  assert.deepEqual(proposer(a(45, 15, [['rouge', 0.4]])).luminosite, ['Moyenne / Diffuse']);
  assert.deepEqual(proposer(a(45, undefined, [['rouge', 0.4]])).luminosite, ['Moyenne / Diffuse']); // ancienne analyse sans contraste
});
test('proposer : palette (3 au plus, seuil, repli sur la couleur principale)', () => {
  assert.deepEqual(proposer(a(50, 10, [['marron', 0.3], ['jaune', 0.25], ['noir', 0.25], ['vert', 0.15]])).palette, ['Brun / Terre', 'Jaune / Or', 'Noir']);
  assert.deepEqual(proposer(a(50, 10, [['bleu', 0.07]])).palette, ['Bleu']);
});
test('proposer : les neutres (gris, noir, blanc) doivent peser davantage pour entrer dans la palette', () => {
  assert.deepEqual(proposer(a(50, 10, [['gris', 0.2], ['vert', 0.2], ['bleu', 0.17]])).palette, ['Vert', 'Bleu']);
  assert.deepEqual(proposer(a(50, 10, [['gris', 0.3], ['vert', 0.2]])).palette, ['Gris', 'Vert']);
});
test('proposer : données absentes ou incomplètes', () => {
  assert.deepEqual(proposer(undefined), {});
  assert.deepEqual(proposer({}), {});
  assert.deepEqual(proposer({ luminosite: 50 }), {});
});
