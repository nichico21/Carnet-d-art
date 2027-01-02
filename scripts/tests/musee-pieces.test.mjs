import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { MAX_OEUVRES, MAX_TOTAL, verifier } from '../../docs/musee/reference/js/scenographie.js';
import { accrocherOu, capacite, reaccrocher, transferer } from '../../docs/musee/reference/js/collection.js';
import { BANCS, MAX_PIECES, SCULPTURES, STYLES, TAILLES, composer, nouveauBatiment, nouvellePiece, regard } from '../../docs/musee/reference/js/pieces.js';

const REF = new URL('../../docs/musee/reference/', import.meta.url), lire = (f) => JSON.parse(readFileSync(new URL(f, REF), 'utf8'));
const modeles = lire('pieces/pieces.json'), teintes = lire('teintes.json'), cadres = lire('cadres.json'); for (const d of Object.values(cadres)) d.largeur = d.section.at(-1)[0];
const o = (x) => ({ id: 'Q1', hauteur: 0.6, largeur: 0.5, cadre: 'gorge', rotation: 0, lumiere: 1, ...x }), T = Object.keys(TAILLES);
const batiments = Object.keys(STYLES).flatMap((s) => [...T.map((t) => [t]), ...T.flatMap((a) => T.map((b) => [a, b])), ['petite', 'moyenne', 'grande'], ['grande', 'petite', 'grande', 'moyenne', 'petite', 'grande']].map((l) => nouveauBatiment(s, l)));
for (const b of batiments) b.pieces.forEach((p, i) => { p.sculpture = ['', 'deux', 'buste', 'cheval'][i % 4]; });

test('tous les éléments demandés existent, avec leur lumière ou leur ombre', () => {
  for (const s of Object.keys(STYLES)) {
    assert.ok(teintes.sols[modeles[s].sol] && teintes.murs[modeles[s].mur]);
    for (const t of T) for (const n of [0, 1, 2]) for (const f of ['salle.glb', 'lumiere.webp']) assert.ok(existsSync(new URL(`pieces/${s}/${t}-${n}/${f}`, REF)), `${s} ${t} ${n} ${f}`);
    for (const f of ['passage/salle.glb', 'passage/lumiere.webp', ...['banc_cuir', 'banc_chene', 'buste', 'cheval'].flatMap((m) => [`${m}/salle.glb`, `${m}/ombre.webp`])]) assert.ok(existsSync(new URL(`pieces/${s}/${f}`, REF)), `${s} ${f}`);
  }
  for (const b of [BANCS, SCULPTURES]) assert.ok(Object.values(b).every(Boolean));
});
test('les pièces se suivent sans trou, chaque mur est au bord de sa pièce et regarde vers elle', () => {
  for (const b of batiments) {
    const s = composer(b, modeles), Z = s.zones.filter((z) => z.cle); assert.equal(Z.length, b.pieces.length); assert.equal(s.zones.length, 2 * Z.length - 1);
    Z.slice(1).forEach((z, i) => assert.ok(Math.abs(z.x[0] - Z[i].x[1] - modeles[b.style].epaisseur) < 2e-3));
    for (const z of Z) for (const [nom, cote, k] of [['nord', 'z', 0], ['sud', 'z', 1], ['ouest', 'x', 0], ['est', 'x', 1]]) {
      const m = s.murs[`${z.cle}-${nom}`], a = cote === 'x' ? 0 : 2; assert.ok(Math.abs(m.origine[a] - z[cote][k]) < 2e-3, `${b.style} ${z.nom} ${nom}`); assert.equal(m.normale[a], k ? -1 : 1);
      const ouvert = (nom === 'ouest' && z !== Z[0]) || (nom === 'est' && z !== Z.at(-1)); assert.equal(m.ouvertures.length, ouvert ? 1 : 0, `${z.nom} ${nom}`);
    }
  }
});
test('on traverse chaque musée du départ au fond, meubles compris', async () => {
  globalThis.addEventListener = () => {}; const { creerVisite } = await import('../../docs/musee/reference/js/visite.js');
  for (const b of batiments) {
    const s = composer(b, modeles), { libre } = creerVisite(s, () => ({ addEventListener() {} }), {}), P = 0.07, vus = new Set(), file = [[s.depart.x, s.depart.z]]; let loin = -99; assert.ok(libre(s.depart.x, s.depart.z), 'départ dégagé');
    while (file.length) { const [x, z] = file.pop(), c = `${Math.round(x / P)},${Math.round(z / P)}`; if (vus.has(c) || !libre(x, z)) continue; vus.add(c); loin = Math.max(loin, x); file.push([x + P, z], [x - P, z], [x, z + P], [x, z - P]); }
    assert.ok(loin > s.zones.at(-1).x[1] - 0.7, JSON.stringify(b));
  }
});
test('douze œuvres par pièce, trente-six en tout', () => {
  const s = composer(nouveauBatiment('contemporain', ['grande', 'petite']), modeles), L = []; assert.equal(capacite(s), 24);
  for (let i = 0; i < 24; i++) { const r = accrocherOu(s, { mur: 'a-nord', x: 0 }, o({ id: `Q${i}` }), L, cadres); if (r.refus) break; L.push(r); }
  assert.ok(L.length > MAX_OEUVRES); assert.equal(L.filter((e) => e.mur.startsWith('a-')).length, MAX_OEUVRES); assert.deepEqual(verifier({ oeuvres: L }, s, cadres).soucis, []);
  assert.equal(capacite(composer(nouveauBatiment('nocturne', Array(MAX_PIECES).fill('grande')), modeles)), MAX_TOTAL);
});
test('changer les pièces garde les œuvres en place quand c’est possible, sinon les rapproche', () => {
  const b = nouveauBatiment('classique', ['grande', 'moyenne']), s = composer(b, modeles), L = [o({ id: 'Q1', mur: 'a-nord', x: 5.175, y: 1.6 }), o({ id: 'Q2', mur: 'b-est', x: 0, y: 1.6 }), o({ id: 'Q3', mur: 'a-ouest', x: 0, y: 1.6 })];
  assert.deepEqual(reaccrocher(L, s, cadres), { oeuvres: L, perdues: 0 });
  b.pieces[0].taille = 'petite'; let r = reaccrocher(L, composer(b, modeles), cadres); assert.equal(r.perdues, 0); assert.equal(r.oeuvres[0].mur, 'a-nord'); assert.deepEqual(r.oeuvres.slice(1), L.slice(1));
  b.pieces.pop(); r = reaccrocher(L, composer(b, modeles), cadres); assert.equal(r.oeuvres.length, 3); assert.ok(r.oeuvres.every((e) => e.mur.startsWith('a-')));
  assert.equal(nouvellePiece('classique', 'petite', [{ id: 'a' }, { id: 'c' }]).id, 'b');
  const t = transferer(lire('scenographies/couleur.json').oeuvres, composer(nouveauBatiment('nocturne', ['moyenne', 'petite']), modeles), cadres); assert.ok(t.oeuvres.length >= 8);
});
test('le regard ne cache jamais ce qu’une ligne droite atteint par les portes, et écarte les angles morts', () => {
  const s = composer(nouveauBatiment('classique', ['moyenne', 'petite', 'grande']), modeles), Z = s.zones, dedans = (x, z) => Z.some((q) => (q.passage ? x >= q.x[0] + 0.5 && x <= q.x[1] - 0.5 : x >= q.x[0] && x <= q.x[1]) && z >= q.z[0] && z <= q.z[1]);
  let vus = 0, caches = 0; const P = []; for (const q of Z) for (const a of [0.1, 0.5, 0.9]) for (const b of [0.06, 0.3, 0.5, 0.7, 0.94]) P.push([q.x[0] + a * (q.x[1] - q.x[0]), q.z[0] + b * (q.z[1] - q.z[0])]);
  for (const [x, z] of P) { const voit = regard(s, x, z); for (const [u, w] of P) {
    if (!dedans(x, z) || !dedans(u, w)) continue; let libre = true; for (let k = 1; k < 400 && libre; k++) libre = dedans(x + (u - x) * k / 400, z + (w - z) * k / 400);
    if (libre) { vus++; assert.ok(voit(u, w), `${x},${z} → ${u},${w}`); } else if (!voit(u, w)) caches++;
  } }
  assert.ok(vus > 500 && caches > 300, `${vus} ${caches}`);
});
