// Lancer : node --test scripts/tests/lib-tri.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { classer, estSensible, fusionnerDetails, lireListeQ, lireTop, requeteDetails, requeteTop, scorer, TYPES_PAR_DEFAUT } from '../lib-tri.mjs';
import { genererPageTri } from '../page-tri.mjs';

const lit = (v) => ({ type: 'literal', value: v });
const uri = (q) => ({ value: `http://www.wikidata.org/entity/${q}` });
const ligne = (q, extra = {}) => ({ item: uri(q), itemLabel: lit(extra.titre ?? 'Titre ' + q), image: lit(extra.image ?? 'http://commons.wikimedia.org/wiki/Special:FilePath/X.jpg'), ...extra.champs });

test('requêteTop : tri par notoriété AVANT la coupe, et valeurs injectées valides', () => {
  const r = requeteTop('Q23402', TYPES_PAR_DEFAUT, 300);
  assert.match(r, /ORDER BY DESC\(\?sitelinks\)/);
  assert.match(r, /LIMIT 300/);
  assert.ok(r.indexOf('ORDER BY') < r.indexOf('LIMIT'));
  assert.match(r, /wdt:P195 wd:Q23402/);
  assert.match(r, /wd:Q3305213/);
  assert.match(r, /SELECT DISTINCT/);
});
test('requêteTop : refuse les entrées invalides (pas d\'injection)', () => {
  assert.throws(() => requeteTop('Q1 } DROP', ['Q3305213'], 10));
  assert.throws(() => requeteTop('Q23402', ['x'], 10));
  assert.throws(() => requeteTop('Q23402', [], 10));
  assert.match(requeteTop('Q23402', ['Q3305213'], 0), /LIMIT 1\b/);
  assert.match(requeteTop('Q23402', ['Q3305213'], 12.9), /LIMIT 12\b/);
});
test('requêteDetails : VALUES et refus des entrées invalides', () => {
  assert.match(requeteDetails(['Q1', 'Q2']), /VALUES \?item \{ wd:Q1 wd:Q2 \}/);
  assert.throws(() => requeteDetails([]));
  assert.throws(() => requeteDetails(['Q1', 'oups']));
});
test('lireTop : ordre conservé, doublons et identifiants invalides ignorés', () => {
  const t = lireTop([{ item: uri('Q5'), sitelinks: lit('30') }, { item: uri('Q3'), sitelinks: lit('12') }, { item: uri('Q5'), sitelinks: lit('30') }, { item: { value: 'http://x/pasunq' } }, { item: uri('Q9') }]);
  assert.deepEqual(t, [{ qid: 'Q5', sitelinks: 30 }, { qid: 'Q3', sitelinks: 12 }, { qid: 'Q9', sitelinks: 0 }]);
});
test('fusionnerDetails : une fiche par œuvre, champs complétés par les autres lignes', () => {
  const r = fusionnerDetails([
    ligne('Q1', { champs: { genreLabel: lit('portrait'), sitelinks: lit('20') } }),
    ligne('Q1', { champs: { creatorLabel: lit('Claude Monet'), inception: lit('1872-01-01T00:00:00Z'), height: lit('50'), width: lit('60'), materialLabel: lit('huile'), typeLabel: lit('peinture') } }),
  ], "Musée d'Orsay");
  assert.equal(r.length, 1);
  assert.equal(r[0].artiste, 'Claude Monet');
  assert.equal(r[0].annee, '1872');
  assert.equal(r[0].sitelinks, 20);
  assert.equal(r[0].genre, 'portrait');
  assert.equal(r[0].technique, 'huile');
  assert.equal(r[0].type, 'peinture');
  assert.equal(r[0].hauteurCm, 50);
  assert.equal(r[0].image.startsWith('https://'), true);
});
test('fusionnerDetails : écarte les œuvres sans titre lisible ou sans image ; artiste non résolu = inconnu', () => {
  const r = fusionnerDetails([
    ligne('Q1', { titre: 'Q777' }),
    { item: uri('Q2'), itemLabel: lit('Sans image') },
    ligne('Q3', { champs: { creatorLabel: lit('Q55') } }),
    ligne('Q4', { champs: { creatorLabel: lit('http://www.wikidata.org/entity/Q9') } }),
  ]);
  assert.deepEqual(r.map((o) => o.wikidataId), ['Q3', 'Q4']);
  assert.equal(r[0].artiste, null);
  assert.equal(r[1].artiste, null);
});
test('fusionnerDetails : contenu sensible et lieu suspect', () => {
  const [a] = fusionnerDetails([ligne('Q1', { champs: { genreLabel: lit('nu féminin'), locationLabel: lit('Musée du Louvre') } })], "Musée d'Orsay");
  assert.equal(a.sensible, true);
  assert.equal(a.localisationSuspecte, true);
  const [b] = fusionnerDetails([ligne('Q2', { champs: { locationLabel: lit("musée d'Orsay") } })], "Musée d'Orsay");
  assert.equal(b.localisationSuspecte, false);
  const [c] = fusionnerDetails([ligne('Q3')], "Musée d'Orsay");
  assert.equal(c.localisationSuspecte, false);
  assert.equal(estSensible(['paysage']), false);
});
test('fusionnerDetails : année invalide ignorée', () => {
  const [a] = fusionnerDetails([ligne('Q1', { champs: { inception: { type: 'literal', value: 'vers 1850' } } })]);
  assert.equal(a.annee, null);
  const [b] = fusionnerDetails([ligne('Q2', { champs: { inception: { type: 'bnode', value: '1850' } } })]);
  assert.equal(b.annee, null);
});
test('score : notoriété croissante, plafonnée, et critères', () => {
  const base = { sitelinks: 0, artiste: null, annee: null, hauteurCm: null, largeurCm: null, genre: null, technique: null, localisationSuspecte: false };
  assert.equal(scorer(base).score, 0);
  const s = (n) => scorer({ ...base, sitelinks: n }).details.notoriete;
  assert.ok(s(1) < s(5) && s(5) < s(20) && s(20) <= s(200));
  assert.equal(s(100000), 60);
  assert.equal(scorer({ ...base, artiste: 'X' }).score, 15);
  assert.equal(scorer({ ...base, annee: '1900' }).score, 10);
  assert.equal(scorer({ ...base, hauteurCm: 1, largeurCm: 1 }).score, 5);
  assert.equal(scorer({ ...base, hauteurCm: 1 }).score, 0);
  assert.equal(scorer({ ...base, genre: 'g' }).score, 5);
  assert.equal(scorer({ ...base, technique: 't' }).score, 5);
  assert.equal(scorer({ ...base, genre: 'g', technique: 't' }).score, 5);
  assert.equal(scorer({ ...base, localisationSuspecte: true }).score, 0);
  const max = scorer({ sitelinks: 1e6, artiste: 'X', annee: '1900', hauteurCm: 1, largeurCm: 1, genre: 'g' });
  assert.equal(max.score, 95);
  assert.equal(scorer({ ...base, sitelinks: 30, localisationSuspecte: true }).score, scorer({ ...base, sitelinks: 30 }).score - 20);
  assert.equal(scorer({ sitelinks: undefined }).score, 0);
});
test('classer : score décroissant, égalités départagées de façon stable', () => {
  const o = (id, sitelinks, artiste) => ({ wikidataId: id, sitelinks, artiste, annee: null, hauteurCm: null, largeurCm: null, genre: null, technique: null, localisationSuspecte: false });
  const r = classer([o('Q2', 3, null), o('Q9', 40, 'A'), o('Q1', 3, null), o('Q5', 0, 'B')]);
  assert.deepEqual(r.map((x) => x.wikidataId), ['Q9', 'Q1', 'Q2', 'Q5']);
  assert.ok(r.every((x) => typeof x.score === 'number'));
});
test('lireListeQ : formats variés, commentaires, doublons', () => {
  assert.deepEqual(lireListeQ('Q1 # une œuvre\nq2, Q3;Q4\n# Q99\nQ1\nabc Q12x Q5'), ['Q1', 'Q2', 'Q3', 'Q4', 'Q5']);
  assert.deepEqual(lireListeQ(''), []);
  assert.deepEqual(lireListeQ(null), []);
});
test('page de tri : contient les œuvres, échappe les titres dangereux', () => {
  const html = genererPageTri({ musee: 'Musée <b>"Test"</b>', qid: 'Q1', repo: 'a/b', date: '2026-12-05', candidats: [{ wikidataId: 'Q7', titre: '</script><img src=x onerror=alert(1)>', artiste: 'A "B"', annee: '1900', type: 'peinture', image: 'https://x/y.jpg', score: 50, sitelinks: 3, sensible: false, localisationSuspecte: true }] });
  assert.ok(html.startsWith('<!doctype html>'));
  assert.equal((html.match(/<\/script>/g) ?? []).length, 1); // seulement la fermeture du vrai script
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('\\u003c/script>'));
  assert.ok(html.includes('<title>Tri — Musée &lt;b&gt;&quot;Test&quot;&lt;/b&gt;</title>'));
  assert.ok(html.includes('"id":"Q7"'));
  assert.ok(html.includes('"suspect":true'));
  assert.ok(html.includes('\\u003c/script>'));
  assert.ok(!html.includes('__DONNEES__') && !html.includes('__TITRE__'));
});
test('page de tri : un $ dans un titre ne casse pas le remplacement', () => {
  const html = genererPageTri({ musee: 'M', qid: 'Q1', repo: 'a/b', date: 'd', candidats: [{ wikidataId: 'Q7', titre: 'Prix $& et $1 et $$', artiste: null, annee: null, type: null, image: 'https://x/y.jpg', score: 1, sitelinks: 0 }] });
  assert.ok(html.includes('Prix $& et $1 et $$'));
});
test('page de tri : caractères de séparation de ligne échappés', () => {
  const html = genererPageTri({ musee: 'M', qid: 'Q1', repo: 'a/b', date: 'd', candidats: [{ wikidataId: 'Q7', titre: 'a\u2028b\u2029c', artiste: null, annee: null, type: null, image: 'https://x/y.jpg', score: 1, sitelinks: 0 }] });
  assert.ok(!html.includes('\u2028') && !html.includes('\u2029'));
});
test('classer : à score égal (notoriété plafonnée), le plus de sitelinks passe devant', () => {
  const o = (id, sitelinks) => ({ wikidataId: id, sitelinks, artiste: 'A', annee: '1900', hauteurCm: 1, largeurCm: 1, genre: 'g', technique: null, localisationSuspecte: false });
  const r = classer([o('Q1', 200), o('Q2', 900)]);
  assert.equal(r[0].score, r[1].score);
  assert.deepEqual(r.map((x) => x.wikidataId), ['Q2', 'Q1']);
});
test('types par défaut : ceux de la collecte existante (peinture en tête)', () => {
  assert.deepEqual(TYPES_PAR_DEFAUT, ['Q3305213', 'Q860861', 'Q93184', 'Q11060274', 'Q1400264', 'Q220659']);
});

import { construireBrutes, lireExport, trouverMusee } from '../lib-tri.mjs';
test('lireExport : sépare validées et écartées (le titre « Écartées » n\'est pas un commentaire ignoré)', () => {
  const texte = "# Validées — Musée d'Orsay (2026-12-05)\nQ1 # Titre A — Artiste\nQ2 # B\n\n# Écartées\nQ3 # C\nQ4 # D\n";
  assert.deepEqual(lireExport(texte), { validees: ['Q1', 'Q2'], ecartees: ['Q3', 'Q4'] });
});
test('lireExport : variantes de titres (accents, casse, singulier)', () => {
  assert.deepEqual(lireExport('# VALIDEES\nQ1\n# ecartees\nQ2'), { validees: ['Q1'], ecartees: ['Q2'] });
  assert.deepEqual(lireExport('# Validée\nQ1\n# Écartée\nQ2'), { validees: ['Q1'], ecartees: ['Q2'] });
});
test('lireExport : sans titres, tout est validé ; doublons ignorés ; vide', () => {
  assert.deepEqual(lireExport('Q1 Q2\nQ2 # x\nQ3'), { validees: ['Q1', 'Q2', 'Q3'], ecartees: [] });
  assert.deepEqual(lireExport(''), { validees: [], ecartees: [] });
  assert.deepEqual(lireExport(undefined), { validees: [], ecartees: [] });
});
test('lireExport : section écartée seule ne valide rien ; ordre inversé accepté', () => {
  assert.deepEqual(lireExport('# Écartées\nQ9'), { validees: [], ecartees: ['Q9'] });
  assert.deepEqual(lireExport('# Écartées\nQ9\n# Validées\nQ1'), { validees: ['Q1'], ecartees: ['Q9'] });
});
test('lireExport : un identifiant avant tout titre est ignoré quand il y a des titres', () => {
  assert.deepEqual(lireExport('Q5\n# Validées\nQ1'), { validees: ['Q1'], ecartees: [] });
});
test('trouverMusee et construireBrutes', () => {
  const musees = [{ wikidataId: 'Q23402', nom: "Musée d'Orsay", ville: 'Paris', pays: 'France' }];
  assert.equal(trouverMusee('Q23402', musees).ville, 'Paris');
  assert.equal(trouverMusee('Q1', musees), null);
  assert.equal(trouverMusee(undefined, musees), null);
  assert.equal(trouverMusee('Q0', musees, "musée d'Orsay").ville, 'Paris');
  assert.equal(trouverMusee('Q0', [{ nom: 'X', nomsCatalogue: ['Musée d\'Orsay'], ville: 'V' }], 'musée d’Orsay'), null);
  assert.equal(trouverMusee('Q0', [{ nom: 'X', nomsCatalogue: ["Musée d'Orsay"], ville: 'V' }], "MUSÉE D'ORSAY").ville, 'V');
  const cand = new Map([['Q1', { wikidataId: 'Q1', museeQid: 'Q23402', museeNom: "musée d'Orsay", titre: 'T', artiste: null, annee: '1900', image: 'https://x', technique: null, hauteurCm: 10, largeurCm: 20, genre: 'portrait', sitelinks: 7, sensible: true, localisationSuspecte: false }], ['Q2', { wikidataId: 'Q2', museeQid: 'Q999', museeNom: 'Autre', titre: 'U', image: 'https://y' }]]);
  const { brutes, introuvables } = construireBrutes(['Q1', 'Q2', 'Q3'], cand, musees);
  assert.deepEqual(introuvables, ['Q3']);
  assert.equal(brutes.length, 2);
  assert.deepEqual(brutes[0], { wikidataId: 'Q1', titre: 'T', artiste: 'Artiste inconnu', annee: '1900', image: 'https://x', technique: null, hauteurCm: 10, largeurCm: 20, genreWikidata: 'portrait', notoriete: 7, lieuConservation: "Musée d'Orsay", ville: 'Paris', pays: 'France', localisationSuspecte: false, contenuSensible: true, museeQid: 'Q23402' });
  assert.equal(brutes[1].lieuConservation, 'Autre');
  assert.equal(brutes[1].ville, 'À compléter');
  assert.equal(brutes[1].notoriete, 0);
  assert.equal(brutes[1].contenuSensible, false);
});
