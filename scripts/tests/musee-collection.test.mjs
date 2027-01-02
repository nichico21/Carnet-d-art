import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAX_OEUVRES, recul, verifier } from '../../docs/musee/reference/js/scenographie.js';
import { accrocherOu, aimanter, chercher, collection, exporter, importer, lireCarnet, mesurer, nouveau, recevoirCarnet, situer, transferer, viser } from '../../docs/musee/reference/js/collection.js';
import { LOT, creerAdresses, fichierCommons } from '../../docs/musee/reference/js/images.js';
import { carnetPourMusee, lienMusee } from '../../src/musee/lien.ts';
import { lireMessage } from '../../src/musee/pont.ts';
import { readdirSync } from 'node:fs';

const REF = new URL('../../docs/musee/reference/', import.meta.url), lire = (f) => JSON.parse(readFileSync(new URL(f, REF), 'utf8'));
const visites = lire('visites.json'), cadres = lire('cadres.json'), teintes = lire('teintes.json'); for (const d of Object.values(cadres)) d.largeur = d.section.at(-1)[0];
const salles = Object.fromEntries(visites.map((v) => [v.salle, lire(`salles/${v.salle}/salle.json`)])), ivoire = salles['classique-ivoire'];
const catalogue = JSON.parse(readFileSync(new URL('../../data/artworks.json', REF), 'utf8')).ARTWORKS;
const o = (x) => ({ id: 'Q1', hauteur: 0.6, largeur: 0.5, cadre: 'dore', rotation: 0, lumiere: 1, ...x }), pres = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);

test('un musée enregistré se relit, se modifie et se supprime', () => {
  const m = {}, boite = collection({ getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }), a = nouveau('nocturne', 'Le mien', [o({ mur: 'nef-nord', x: 1, y: 1.6 })]);
  assert.ok(boite.enregistrer(a)); assert.equal(boite.lire(a.id).nom, 'Le mien'); assert.deepEqual(boite.lire(a.id).oeuvres, a.oeuvres);
  a.teintes.murs.nuit = 'prune'; a.musique = false; boite.enregistrer(a); assert.equal(boite.liste().length, 1);
  const s = verifier(boite.lire(a.id), salles.nocturne, cadres).scenographie; assert.equal(s.teintes.murs.nuit, 'prune'); assert.equal(s.musique, false); assert.equal(s.id, a.id);
  boite.supprimer(a.id); assert.equal(boite.lire(a.id), null);
  assert.equal(collection({ getItem: () => null, setItem: () => { throw new Error('plein'); } }).enregistrer(a), false);
  assert.deepEqual(collection({ getItem: () => 'abîmé' }).liste(), []);
});
test('dimensions : lues, remises dans le sens de l’image, estimées quand elles manquent', () => {
  const t = mesurer('65.5 × 50.5 cm', 0.77); pres(t.hauteur, 0.655); pres(t.largeur, 0.505); assert.equal(t.taille, undefined);
  const inverse = mesurer('54.3 × 76.2 cm', 76.2 / 54.3 > 1 ? 54.3 / 76.2 : 1); assert.ok(inverse.hauteur > inverse.largeur);
  pres(mesurer('2122 × 2762 cm', 1.3).largeur, 2.762); // en fait des millimètres
  const e = mesurer(null, 2); assert.equal(e.taille, 'estimee'); pres(e.largeur, 0.8); pres(e.hauteur, 0.4);
  for (const a of catalogue) { const m = mesurer(a.dimensions, 0); assert.ok(m.hauteur > 0.03 && m.largeur > 0.03 && m.hauteur <= 15 && m.largeur <= 15, a.id); }
});
test('une œuvre ne se pose ni sur une autre, ni devant un passage, ni hors du mur', () => {
  const m = ivoire.murs['ivoire-nord'], a = o({ mur: 'ivoire-nord', x: 1.7, y: 1.6 });
  assert.equal(situer(m, 'ivoire-nord', o(), 1.9, 1.6, [a], cadres).ok, false); assert.equal(situer(m, 'ivoire-nord', o(), 3.2, 1.6, [a], cadres).ok, true);
  assert.equal(situer(ivoire.murs['ivoire-est'], 'ivoire-est', o(), 0, 1.6, [], cadres).ok, false);
  const p = situer(m, 'ivoire-nord', o(), 99, 99, [], cadres); assert.ok(p.ok && p.x < 7 && p.y < 4); assert.ok(situer(m, 'ivoire-nord', o({ hauteur: 9 }), 0, 1.6, [], cadres).impossible);
  assert.deepEqual(aimanter(m, 1.75, 1.55), { x: 1.725, y: 1.6 }); assert.deepEqual(aimanter(m, 3, 2), { x: 3, y: 2 });
});
test('accrocher vise le mur regardé, réduit les géants et s’arrête au maximum', () => {
  for (const s of Object.values(salles)) {
    const mur = Object.keys(s.murs)[1], L = [];
    for (let i = 0; i < MAX_OEUVRES; i++) { const r = accrocherOu(s, { mur, x: 0 }, o({ id: `Q${i}` }), L, cadres); assert.ok(r.mur, s.id); if (!i) assert.equal(r.mur, mur); L.push(r); }
    assert.equal(accrocherOu(s, { mur, x: 0 }, o({ id: 'Q99' }), L, cadres).refus, 'plein');
    assert.deepEqual(verifier({ oeuvres: L }, s, cadres).soucis.filter((x) => !/moulure/.test(x)), [], s.id);
    const g = accrocherOu(s, { mur, x: 0 }, o({ hauteur: 9, largeur: 11.7 }), [], cadres); assert.equal(g.taille, 'reduite'); pres(g.largeur / g.hauteur, 1.3);
    assert.equal(verifier({ oeuvres: [g] }, s, cadres).scenographie.oeuvres.length, 1);
  }
});
test('un buste près du mur ne cache pas une œuvre ajoutée', () => {
  const m = ivoire.murs, r = accrocherOu(ivoire, { mur: 'ivoire-est', x: -3 }, o(), [], cadres), n = m[r.mur].normale, x = m[r.mur].origine[0] + n[2] * r.x, z = m[r.mur].origine[2] - n[0] * r.x;
  for (const [x0, z0, x1, z1] of ivoire.obstacles.slice(2)) assert.ok(Math.hypot((x0 + x1) / 2 - x, (z0 + z1) / 2 - z) > 0.8, `${r.mur} ${r.x}`);
});
test('chaque accrochage fourni passe dans les autres salles sans chevauchement', () => {
  for (const v of visites) for (const s of Object.values(salles)) {
    const L = lire(`scenographies/${v.scenographie}.json`).oeuvres, r = transferer(L, s, cadres); assert.equal(r.oeuvres.length + r.perdues, L.length);
    assert.deepEqual(verifier(r, s, cadres).soucis.filter((x) => !/moulure/.test(x)), [], `${v.scenographie} → ${s.id}`);
  }
});
test('le doigt trouve le bon mur, traverse les passages et suit au-delà du bord', () => {
  const v = viser(ivoire.murs, [1, 1.65, 0], [0, 0, -1]); assert.equal(v.mur, 'ivoire-nord'); pres(v.x, 1); pres(v.y, 1.65);
  const sud = viser(ivoire.murs, [1, 1.65, 0], [0, 0, 1]); assert.equal(sud.mur, 'ivoire-sud'); pres(sud.x, -1);
  assert.match(viser(ivoire.murs, [0, 1.65, 0], [1, 0, 0]).mur, /^verte/); assert.equal(viser(ivoire.murs, [0, 1.65, 0], [0, 1, 0]), null);
  assert.ok(viser({ n: ivoire.murs['ivoire-nord'] }, [0, 1, 0], [2, 0, -1], true).x > 7);
});
test('recherche sans accents ni casse, tous les mots exigés', () => {
  const r = chercher(catalogue, 'VETHEUIL monet'); assert.ok(r.length); for (const a of r) assert.match(a.artiste, /Monet/);
  assert.match(chercher(catalogue, 'van gogh')[0].artiste, /Gogh/); assert.deepEqual(chercher(catalogue, '  '), []);
});
test('teintes : chaque salle se repeint, chaque couleur a un nom', () => {
  for (const s of Object.values(salles)) for (const z of s.zones) assert.ok(z.passage || teintes.murs[z.teinte], `${s.id} ${z.nom}`);
  for (const g of ['murs', 'plafonds', 'sols']) for (const t of Object.values(teintes[g])) assert.ok(t.nom && /^#[0-9a-f]{6}$/.test(t.couleur));
});
test('une œuvre passe devant les moulures, sans s’écarter du mur ailleurs', () => {
  const m = ivoire.murs['ivoire-nord']; assert.equal(recul(m, o({ x: 1.725, y: 1.6 }), 0.1), 0); assert.ok(recul(m, o({ x: 0, y: 1.6 }), 0.1) > 0.03); assert.ok(recul(m, o({ x: 1.725, y: 1 }), 0.1) > 0.046);
  assert.equal(recul(salles.nocturne.murs['nef-nord'], o({ x: 0, y: 0.6 }), 0.1), 0);
  const r = accrocherOu(ivoire, { mur: 'ivoire-nord', x: 0.2 }, o(), [], cadres); assert.equal(Math.abs(r.x), 1.725);
});
test('les adresses d’images sont demandées par lots, noms corrigés et fichiers renommés compris', async () => {
  const F = 'https://commons.wikimedia.org/wiki/Special:FilePath/'; assert.equal(fichierCommons(`${F}a%20%C3%A9_b.jpg?width=2`), 'a é b.jpg');
  for (const a of catalogue) assert.ok(!/FilePath/.test(a.imageUrl) || fichierCommons(a.imageUrl), a.id);
  const vues = []; let panne = true;
  const adresse = creerAdresses(async (u) => {
    if (panne) { panne = false; throw new Error('429'); } const T = new URL(u).searchParams.get('titles').split('|'); vues.push(T.length);
    return { query: { normalized: [{ from: 'File:a.jpg', to: 'File:A.jpg' }], redirects: [{ from: 'File:A.jpg', to: 'File:B.jpg' }], pages: [{ title: 'File:B.jpg', imageinfo: [{ thumburl: 'u/B' }] }, { title: 'File:C.jpg', imageinfo: [{ url: 'u/C' }] }, { title: 'File:D.jpg', missing: true }] } };
  });
  assert.equal(await adresse(`${F}a.jpg`), null); // une panne n'est pas retenue
  assert.deepEqual(await Promise.all(['a', 'C', 'D'].map((n) => adresse(`${F}${n}.jpg`))), ['u/B', 'u/C', null]); assert.equal(await adresse('https://ailleurs/x.jpg'), 'https://ailleurs/x.jpg');
  await Promise.all(Array.from({ length: LOT + 5 }, (_, i) => adresse(`${F}${i}.jpg`))); assert.deepEqual(vues, [3, LOT, 5]);
});
test('le carnet passe de l’application au musée, et l’adresse est nettoyée', () => {
  const m = {}, boite = { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; let propre; assert.equal(lireCarnet(boite), null);
  const u = new URL(lienMusee(carnetPourMusee(['Q1', 'Q2', 'x y'], { Q2: 5 }), 'abbaye')); assert.equal(u.search, '?salle=abbaye'); assert.ok(recevoirCarnet(boite, u, { replaceState: (a, b, c) => { propre = c; } }));
  assert.deepEqual(lireCarnet(boite), ['Q2', 'Q1']); assert.equal(propre, '/Carnet-d-art/musee/reference/?salle=abbaye'); assert.equal(recevoirCarnet(boite, { hash: '' }), false);
  recevoirCarnet(boite, new URL(lienMusee(carnetPourMusee([]))), { replaceState() {} }); assert.deepEqual(lireCarnet(boite), []);
});

test('un musée copié dans le navigateur se retrouve dans l’application', () => {
  const memoire = () => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; }, a = collection(memoire()), b = collection(memoire());
  const x = { ...nouveau('compose', 'À moi', [o({ mur: 'a-nord', x: 1, y: 1.6 })]), batiment: { style: 'nocturne', pieces: ['petite'] }, musique: 'magnificat' }; a.enregistrer(x); a.enregistrer(nouveau('abbaye', 'Autre'));
  assert.deepEqual(importer(exporter(a.liste()), b), { ajoutes: 2, connus: 0 }); const r = b.lire(x.id); assert.equal(r.nom, 'À moi'); assert.deepEqual(r.batiment, x.batiment); assert.deepEqual(r.oeuvres, x.oeuvres); assert.equal(r.musique, 'magnificat');
  assert.deepEqual(importer(exporter(a.liste()), b), { ajoutes: 0, connus: 2 }); // rien n'est écrasé ni doublé
  for (const t of ['', 'bonjour', '[]', '{"musees":[]}']) assert.throws(() => importer(t, b));
  assert.deepEqual(importer('{"carnet":"musees","musees":[null,{"id":"../x","nom":"n","salle":"abbaye","oeuvres":[]}]}', b), { ajoutes: 0, connus: 0 });
});

test('l’application ne retient que les messages du musée, et propose chaque visite', () => {
  assert.deepEqual(lireMessage('{"type":"fiche-oeuvre","id":"Q1","x":1}'), { type: 'fiche-oeuvre', id: 'Q1' }); assert.deepEqual(lireMessage('{"type":"fermer"}'), { type: 'fermer' });
  for (const t of ['', 'null', '{"type":"fiche-oeuvre"}', '{"type":"autre"}']) assert.equal(lireMessage(t), null);
  const proposees = [...readFileSync(new URL('../../src/musee/salles.ts', import.meta.url), 'utf8').matchAll(/id: '([\w-]+)'/g)].map((m) => m[1]).sort();
  assert.deepEqual(proposees, visites.map((v) => v.salle).sort()); assert.deepEqual(readdirSync(new URL('../../assets/musee/', import.meta.url)).sort(), proposees.map((s) => `${s}.jpg`));
});
