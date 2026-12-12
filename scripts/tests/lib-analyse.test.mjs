import test from 'node:test';
import assert from 'node:assert/strict';
import { analyserPixels, nommerCouleur, rapport, urlMiniature, versTSV } from '../lib-analyse.mjs';

const unie = (r, g, b, n = 100) => Uint8Array.from({ length: 3 * n }, (_, i) => [r, g, b][i % 3]);

test('nommerCouleur : couleurs franches', () => {
  const att = { rouge: [200, 20, 20], orange: [240, 140, 20], jaune: [240, 220, 40], vert: [40, 160, 60], bleu: [30, 60, 200], violet: [130, 40, 170], noir: [10, 10, 10], blanc: [250, 250, 250], gris: [128, 128, 128] };
  for (const [nom, [r, g, b]] of Object.entries(att)) assert.equal(nommerCouleur(r, g, b), nom, nom);
});
test('nommerCouleur : bruns, roses, turquoise', () => {
  assert.equal(nommerCouleur(110, 70, 40), 'marron');
  assert.equal(nommerCouleur(150, 110, 70), 'marron');
  assert.equal(nommerCouleur(240, 170, 190), 'rose');
  assert.equal(nommerCouleur(60, 170, 190), 'bleu');
});
test('nommerCouleur : un pixel faiblement teinté garde sa teinte, un vrai gris reste gris', () => {
  assert.equal(nommerCouleur(150, 160, 140), 'vert');
  assert.equal(nommerCouleur(140, 150, 170), 'bleu');
  assert.equal(nommerCouleur(128, 128, 128), 'gris');
  assert.equal(nommerCouleur(140, 133, 132), 'gris');
  assert.equal(nommerCouleur(50, 52, 50), 'gris');
});
test('versTSV : valeurs de référence', () => {
  assert.deepEqual(versTSV(255, 0, 0), { h: 0, s: 1, v: 1 });
  assert.equal(Math.round(versTSV(0, 0, 255).h), 240);
  assert.equal(versTSV(0, 0, 0).s, 0);
});
test('analyserPixels : image unie bleue', () => {
  const r = analyserPixels(unie(30, 60, 200));
  assert.equal(r.dominante, 'bleu');
  assert.deepEqual(r.couleurs, [{ nom: 'bleu', poids: 1 }]);
  assert.ok(r.saturation > 80);
  assert.ok(r.luminosite > 15 && r.luminosite < 35);
  assert.equal(r.contraste, 0);
});
test('analyserPixels : moitié noir, moitié blanc', () => {
  const px = new Uint8Array(600);
  px.fill(255, 300);
  const r = analyserPixels(px);
  assert.equal(r.luminosite, 50);
  assert.equal(r.contraste, 100);
  assert.equal(r.saturation, 0);
  assert.deepEqual(r.couleurs.map((c) => c.nom).sort(), ['blanc', 'noir']);
});
test('analyserPixels : ignore les couleurs sous 5 %, garde 4 au plus, vide ok', () => {
  const px = new Uint8Array(3 * 100);
  for (let i = 0; i < 100; i++) { const c = i < 97 ? [200, 20, 20] : [30, 60, 200]; px.set(c, 3 * i); }
  assert.deepEqual(analyserPixels(px).couleurs.map((c) => c.nom), ['rouge']);
  assert.deepEqual(analyserPixels(new Uint8Array(0)), { luminosite: 0, contraste: 0, saturation: 0, couleurs: [], dominante: null });
});
test('rapport et urlMiniature', () => {
  assert.equal(rapport(800, 600), 1.333);
  assert.equal(rapport(0, 5), null);
  assert.equal(rapport(undefined, 5), null);
  assert.equal(urlMiniature('https://commons.wikimedia.org/wiki/Special:FilePath/A%20b.jpg'), 'https://commons.wikimedia.org/wiki/Special:FilePath/A%20b.jpg?width=400');
  assert.equal(urlMiniature('https://commons.wikimedia.org/wiki/Special:FilePath/A.jpg?width=900', 300), 'https://commons.wikimedia.org/wiki/Special:FilePath/A.jpg?width=300');
  assert.equal(urlMiniature('http://localhost:1/x.jpg'), 'http://localhost:1/x.jpg');
  assert.equal(urlMiniature(undefined), null);
});
