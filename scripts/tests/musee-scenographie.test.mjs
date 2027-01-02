import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { serialiser, verifier } from '../../docs/musee/reference/js/scenographie.js';

const REF = new URL('../../docs/musee/reference/', import.meta.url);
const lire = (f) => JSON.parse(readFileSync(new URL(f, REF), 'utf8'));
const salle = lire('salles/classique-ivoire/salle.json'), cadres = lire('cadres.json');
for (const d of Object.values(cadres)) d.largeur = d.section.at(-1)[0];
const o = (x) => ({ id: 'Q1', mur: 'ivoire-nord', x: 1.725, y: 1.6, hauteur: 0.6, largeur: 0.5, cadre: 'dore', ...x });
const v = (...l) => verifier({ oeuvres: l }, salle, cadres);

test('les scénographies fournies sont valides, leurs œuvres au catalogue et leurs images présentes', () => {
  const ids = new Set(JSON.parse(readFileSync(new URL('../../data/artworks.json', REF), 'utf8')).ARTWORKS.map((a) => a.id));
  for (const f of readdirSync(new URL('scenographies/', REF))) {
    const s = lire(`scenographies/${f}`), r = verifier(s, lire(`salles/${s.salle}/salle.json`), cadres);
    assert.deepEqual(r.soucis, [], f); assert.equal(r.scenographie.oeuvres.length, s.oeuvres.length);
    for (const e of s.oeuvres) { assert.ok(ids.has(e.id), e.id); if (e.image) assert.ok(existsSync(new URL(e.image, REF)), e.image); }
  }
});
test('une œuvre hors du mur est ramenée à l’intérieur, cadre compris', () => {
  const [e] = v(o({ x: 99, y: -3 })).scenographie.oeuvres, mur = salle.murs['ivoire-nord'];
  assert.ok(Math.abs(e.x + 0.25 + cadres.dore.largeur - mur.longueur / 2) < 1e-9);
  assert.ok(Math.abs(e.y - 0.3 - cadres.dore.largeur - mur.accroche[0]) < 1e-9);
});
test('mur inconnu, dimensions absentes et œuvre trop grande sont écartés et signalés', () => {
  const r = v(o({ mur: 'plafond' }), o({ hauteur: null }), o({ hauteur: 9 }));
  assert.equal(r.scenographie.oeuvres.length, 0); assert.equal(r.soucis.length, 3);
});
test('chevauchement signalé, cadre inconnu remplacé', () => {
  assert.equal(v(o(), o({ id: 'Q2', x: 2 })).soucis.length, 1);
  assert.equal(v(o(), o({ id: 'Q2', x: 5.175 })).soucis.length, 0);
  assert.equal(v(o({ cadre: 'zzz' })).scenographie.oeuvres[0].cadre, 'dore');
});
test('enregistrer puis relire redonne la même scénographie', () => {
  const s = v(o({ x: 1.25, rotation: 2, cadre: 'noir', lumiere: 0.5 })).scenographie;
  assert.deepEqual(verifier(JSON.parse(serialiser(s)), salle, cadres).scenographie, s);
});
test('pas d’œuvre dans une arche, et une œuvre à cheval sur une moulure est signalée', () => {
  const arche = v(o({ mur: 'ivoire-est', x: 0.2 })); assert.equal(arche.scenographie.oeuvres.length, 0); assert.match(arche.soucis[0], /passage/);
  const moulure = v(o({ x: 0 })); assert.equal(moulure.scenographie.oeuvres.length, 1); assert.match(moulure.soucis[0], /moulure/);
});
test('chaque visite a sa salle, son accrochage, son plan et des teintes connues', () => {
  const teintes = lire('teintes.json');
  for (const q of lire('visites.json')) {
    const s = lire(`salles/${q.salle}/salle.json`), plan = q.salle === 'abbaye' ? null : JSON.parse(readFileSync(new URL(`../musee/plans/${q.salle}.json`, import.meta.url), 'utf8')); // l'abbaye a son propre script
    assert.equal(s.id, q.salle); if (plan) assert.equal(plan.id, q.salle); assert.equal(lire(`scenographies/${q.scenographie}.json`).salle, q.salle);
    assert.ok(teintes.sols[s.sol]); for (const e of plan?.salles || []) assert.ok(teintes.murs[e.mur], e.mur); for (const z of s.zones) if (!z.passage) assert.ok(teintes.murs[z.teinte], z.teinte);
    for (const t of [...Object.values(teintes.murs), ...Object.values(teintes.sols)]) if (t.images) for (const f of ['', '_normale']) assert.ok(existsSync(new URL(`matieres/${t.images}${f}.webp`, REF)));
    for (const f of ['salle.glb', 'lumiere.webp']) assert.ok(existsSync(new URL(`salles/${q.salle}/${f}`, REF)));
  }
});
test('on peut traverser chaque salle du départ jusqu’au fond', async () => {
  globalThis.addEventListener = () => {}; const rien = { addEventListener() {} };
  const { creerVisite } = await import('../../docs/musee/reference/js/visite.js');
  for (const q of lire('visites.json')) {
    const s = lire(`salles/${q.salle}/salle.json`), { libre } = creerVisite(s, () => rien, {}), fin = s.zones.at(-1), P = 0.1;
    const cle = (x, z) => `${Math.round(x / P)},${Math.round(z / P)}`, vus = new Set(), file = [[Math.round(s.depart.x / P) * P, Math.round(s.depart.z / P) * P]];
    assert.ok(libre(s.depart.x, s.depart.z), 'départ dégagé'); let loin = -99;
    while (file.length) { const [x, z] = file.pop(); if (vus.has(cle(x, z)) || !libre(x, z)) continue; vus.add(cle(x, z)); loin = Math.max(loin, x); file.push([x + P, z], [x - P, z], [x, z + P], [x, z - P]); }
    assert.ok(loin > fin.x[1] - 0.6, q.salle);
  }
});
