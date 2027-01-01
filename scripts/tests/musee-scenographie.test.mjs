import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { serialiser, verifier } from '../../docs/musee/reference/js/scenographie.js';

const REF = new URL('../../docs/musee/reference/', import.meta.url);
const lire = (f) => JSON.parse(readFileSync(new URL(f, REF), 'utf8'));
const salle = lire('salle/salle.json'), cadres = lire('cadres.json');
for (const d of Object.values(cadres)) d.largeur = d.section.at(-1)[0];
const o = (x) => ({ id: 'Q1', mur: 'nord', x: 0, y: 1.6, hauteur: 0.6, largeur: 0.5, cadre: 'dore', ...x });
const v = (...l) => verifier({ oeuvres: l }, salle, cadres);

test('les scénographies fournies sont valides, leurs œuvres au catalogue et leurs images présentes', () => {
  const ids = new Set(JSON.parse(readFileSync(new URL('../../data/artworks.json', REF), 'utf8')).ARTWORKS.map((a) => a.id));
  for (const f of readdirSync(new URL('scenographies/', REF))) {
    const s = lire(`scenographies/${f}`), r = verifier(s, salle, cadres);
    assert.deepEqual(r.soucis, [], f); assert.equal(r.scenographie.oeuvres.length, s.oeuvres.length);
    for (const e of s.oeuvres) { assert.ok(ids.has(e.id), e.id); if (e.image) assert.ok(existsSync(new URL(e.image, REF)), e.image); }
  }
});
test('une œuvre hors du mur est ramenée à l’intérieur, cadre compris', () => {
  const [e] = v(o({ x: 99, y: -3 })).scenographie.oeuvres, mur = salle.murs.nord;
  assert.ok(Math.abs(e.x + 0.25 + cadres.dore.largeur - mur.longueur / 2) < 1e-9);
  assert.ok(Math.abs(e.y - 0.3 - cadres.dore.largeur - mur.accroche[0]) < 1e-9);
});
test('mur inconnu, dimensions absentes et œuvre trop grande sont écartés et signalés', () => {
  const r = v(o({ mur: 'plafond' }), o({ hauteur: null }), o({ hauteur: 9 }));
  assert.equal(r.scenographie.oeuvres.length, 0); assert.equal(r.soucis.length, 3);
});
test('chevauchement signalé, cadre inconnu remplacé', () => {
  assert.equal(v(o(), o({ id: 'Q2', x: 0.4 })).soucis.length, 1);
  assert.equal(v(o(), o({ id: 'Q2', x: 2 })).soucis.length, 0);
  assert.equal(v(o({ cadre: 'zzz' })).scenographie.oeuvres[0].cadre, 'dore');
});
test('enregistrer puis relire redonne la même scénographie', () => {
  const s = v(o({ x: 1.25, rotation: 2, cadre: 'noir', lumiere: 0.5 })).scenographie;
  assert.deepEqual(verifier(JSON.parse(serialiser(s)), salle, cadres).scenographie, s);
});
