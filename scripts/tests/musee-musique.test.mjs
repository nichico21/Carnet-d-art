import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { choisirAmbiance, mention } from '../../docs/musee/reference/js/musique.js';
import { STYLES } from '../../docs/musee/reference/js/pieces.js';

const REF = new URL('../../docs/musee/reference/', import.meta.url), lire = (f) => JSON.parse(readFileSync(new URL(f, REF), 'utf8'));
const ambiances = lire('ambiances.json'), LIBRES = ['domaine public', 'CC0', 'CC BY 3.0', 'CC BY 4.0', 'CC BY-SA 3.0', 'CC BY-SA 4.0', 'création originale'];

test('chaque morceau existe, reste léger et porte une licence libre avec sa source', () => {
  for (const [id, m] of Object.entries(ambiances.morceaux)) {
    const notre = m.licence === 'création originale';
    for (const k of ['nom', 'titre', 'compositeur', 'interprete', 'licence', 'fichier', ...(notre ? [] : ['source', 'licenceUrl'])]) assert.ok(m[k], `${id} : ${k} manque`);
    assert.ok(LIBRES.includes(m.licence), `${id} : ${m.licence}`); if (!notre) { assert.match(m.source, /^https:/); assert.match(m.licenceUrl, /^https:\/\/creativecommons\.org/); }
    assert.ok(statSync(new URL(m.fichier, REF)).size < 5e6, `${id} trop lourd`); assert.ok(mention(m)[0][0].includes(m.interprete));
  }
  for (const s of [...lire('visites.json').map((v) => v.salle), ...Object.keys(STYLES)]) assert.ok(ambiances.salles[s], `${s} sans musique`);
  const connues = [...lire('visites.json').map((v) => v.salle), ...Object.keys(STYLES)];
  for (const [s, m] of Object.entries(ambiances.salles)) { assert.ok(connues.includes(s), s); assert.ok(ambiances.morceaux[m], m); }
});

test('le musée joue le morceau choisi, sinon celui de son style ou de sa salle', () => {
  const A = { morceaux: { a: {}, b: {}, c: {} }, salles: { nocturne: 'b', abbaye: 'c' } };
  assert.equal(choisirAmbiance(A, 'abbaye'), 'c'); assert.equal(choisirAmbiance(A, 'inconnue'), 'a');
  assert.equal(choisirAmbiance(A, 'compose', { batiment: { style: 'nocturne' } }), 'b');
  assert.equal(choisirAmbiance(A, 'abbaye', { musique: 'b' }), 'b');
  for (const musique of [true, false, 'disparu', undefined]) assert.equal(choisirAmbiance(A, 'abbaye', { musique }), 'c');
});
