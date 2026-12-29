import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { aplatirCaracteristiques, appliquerQualification, choisirLot, construireDonnees, imbriquerCaracteristiques, lireExportQualif, lireLot, mouvementsDeFiche, mouvementsDeQualification, prochainNomLot, verifierQualification } from '../lib-qualif.mjs';
import { lireArbre } from '../lib-themes.mjs';

const ici = path.dirname(fileURLToPath(import.meta.url));
const DEF = JSON.parse(fs.readFileSync(path.join(ici, '..', 'catalog', 'registres', 'caracteristiques.json'), 'utf-8'));
const ARBRE = lireArbre(fs.readFileSync(path.join(ici, '..', 'catalog', 'sources', 'themes_arbre.txt'), 'utf-8'));
const MOUV = ['Impressionnisme', 'Baroque', 'Modernisme'];
const CTX = { vocabMouvements: MOUV, arbreThemes: ARBRE, definition: DEF };

test('choisirLot : reproductible, sans doublon, ignore ce qui est déjà qualifié ou sans image', () => {
  const fiches = Array.from({ length: 50 }, (_, i) => ({ id: `Q${i + 1}`, image: 'http://x', ...(i % 10 === 0 ? { qualifieLe: '2026-12-01' } : {}) }));
  fiches.push({ id: 'Q999' }, { id: 'abc', image: 'http://x' });
  const a = choisirLot(fiches, 10, 'g1');
  assert.deepEqual(choisirLot(fiches, 10, 'g1'), a);
  assert.notDeepEqual(choisirLot(fiches, 10, 'g2'), a);
  assert.equal(new Set(a).size, 10);
  for (const id of a) { const f = fiches.find((x) => x.id === id); assert.ok(f.image && !f.qualifieLe); }
  assert.equal(choisirLot(fiches, 1000, 'g1').length, 45); // 50 fiches, dont 5 déjà qualifiées
});
test('lireLot : commentaires, doublons, lignes parasites', () => {
  assert.deepEqual(lireLot('# lot\nQ1\n Q2 # note\n\nQ1\nabc\nQ3x\n'), ['Q1', 'Q2']);
  assert.deepEqual(lireLot(undefined), []);
});
test('aplatir / imbriquer les caractéristiques : aller-retour', () => {
  const imb = { temperature: 'Chaude', luminosite: ['Sombre'], palette: ['Rouge', 'Noir'], emotions: { valence: 'Positive', types: ['Joie'] } };
  const plat = aplatirCaracteristiques(imb, DEF);
  assert.deepEqual(plat, { temperature: 'Chaude', luminosite: ['Sombre'], palette: ['Rouge', 'Noir'], 'emotions.valence': 'Positive', 'emotions.types': ['Joie'] });
  assert.deepEqual(imbriquerCaracteristiques(plat), imb);
  assert.deepEqual(imbriquerCaracteristiques({ temperature: '', palette: [], 'emotions.valence': undefined }), {});
  assert.deepEqual(aplatirCaracteristiques(undefined, DEF), {});
});
test('construireDonnees : valeurs de départ = fiche, sinon propositions', () => {
  const fiches = [
    { id: 'Q1', titre: 'A', artiste: 'X', annee: '1880', image: 'https://commons.wikimedia.org/wiki/Special:FilePath/a.jpg', mouvement: null, analyse: { luminosite: 75, contraste: 10, couleurs: [{ nom: 'jaune', poids: 0.5 }] } },
    { id: 'Q2', titre: 'B', image: 'http://x/b.jpg', mouvement: 'Baroque', themes: ['Judith'], caracteristiques: { temperature: 'Froide' }, analyse: { luminosite: 75, contraste: 10, couleurs: [{ nom: 'jaune', poids: 0.5 }] } },
    { id: 'Q3', image: 'http://x/c.jpg', mouvement: 'Non déterminé' },
  ];
  const props = { Q1: { propose: 'Impressionnisme', source: 'oeuvre', confiance: 'haute', autres: [] }, Q3: { propose: 'Modernisme', source: 'artiste', confiance: 'faible', autres: ['Baroque'] } };
  const d = construireDonnees({ nom: 'essai', repo: 'u/r', date: '2026-12-12', fiches, propositionsMouvements: props, vocabMouvements: MOUV, arbreThemes: ARBRE, definition: DEF });
  const [o1, o2, o3] = d.oeuvres;
  assert.deepEqual(o1.init.mouvements, ['Impressionnisme']);
  assert.equal(o1.image, 'https://commons.wikimedia.org/wiki/Special:FilePath/a.jpg?width=900');
  assert.deepEqual(o1.init.c.luminosite, ['Claire / Plein jour']);
  assert.equal(o1.init.c.temperature, 'Chaude');
  assert.deepEqual(o1.init.c.palette, ['Jaune / Or']);
  assert.deepEqual(o2.init.mouvements, ['Baroque']);
  assert.deepEqual(o2.mv.courants, ['Baroque']);
  assert.deepEqual(o2.init.themes, ['Judith']);
  assert.equal(o2.init.c.temperature, 'Froide');      // la fiche l'emporte sur la proposition
  assert.equal(o2.auto.temperature, 'Chaude');         // mais la proposition reste visible (✦)
  assert.deepEqual(o3.mv.courants, []);
  assert.deepEqual(o3.init.mouvements, ['Modernisme']);
  assert.deepEqual(o3.mv.autres, ['Baroque']);
  assert.deepEqual(o3.init.c, {});
  assert.equal(d.champs.length, 10);
  assert.deepEqual(d.champs.find((c) => c.cle === 'luminosite'), { cle: 'luminosite', libelle: 'Luminosité', choix: 'multiple', max: 2, valeurs: DEF.champs[1].valeurs });
});
test('lireExportQualif : commentaires ignorés, doublon -> dernière ligne, erreurs signalées', () => {
  const t = '# titre\n{"id":"Q1","mouvement":"Baroque"}\n\n{"id":"Q2"}\n{"id":"Q1","mouvement":"Modernisme"}\n{pas json\n{"mouvement":"X"}\nbruit\n';
  const r = lireExportQualif(t);
  assert.deepEqual(r.qualifications, [{ id: 'Q1', mouvement: 'Modernisme' }, { id: 'Q2' }]);
  assert.deepEqual(r.erreurs, ['ligne 6 : JSON illisible', 'ligne 7 : pas d\'identifiant']);
  assert.deepEqual(lireExportQualif(undefined), { qualifications: [], erreurs: [] });
});
test('verifierQualification', () => {
  assert.deepEqual(verifierQualification({ id: 'Q1', mouvement: 'Baroque', themes: ['Judith', 'Marine'], caracteristiques: { palette: ['Rouge'], emotions: { valence: 'Positive' } } }, CTX), []);
  assert.deepEqual(verifierQualification({ id: 'Q1' }, CTX), []);
  const p = verifierQualification({ id: 'x', mouvement: 'Inconnu', themes: ['Religion et spiritualité', 'Zzz'], caracteristiques: { temperature: 'Tiède' } }, CTX);
  assert.deepEqual(p, ['identifiant invalide : x', 'mouvement hors liste : « Inconnu »', 'thème hors liste : « Religion et spiritualité »', 'thème hors liste : « Zzz »', 'caractéristiques : temperature : « Tiède » n\'est pas dans la liste']);
  assert.deepEqual(verifierQualification({ id: 'Q1', themes: 'Judith' }, CTX), ['themes : une liste attendue']);
});
test('appliquerQualification : ne touche que les champs de qualification', () => {
  const f = { id: 'Q1', titre: 'T', statut: 'brouillon', mouvement: null, themes: [], description_formelle: 'texte', caracteristiques: { densite: 'Épurée' } };
  const n = appliquerQualification(f, { id: 'Q1', mouvement: 'Baroque', themes: ['Judith'], caracteristiques: { temperature: 'Chaude' } }, '2026-12-12');
  assert.deepEqual(n, { id: 'Q1', titre: 'T', statut: 'brouillon', mouvement: 'Baroque', mouvements: ['Baroque'], themes: ['Judith'], description_formelle: 'texte', caracteristiques: { temperature: 'Chaude' }, qualifieLe: '2026-12-12' });
  assert.equal(f.mouvement, null); // l'original n'est pas modifié
  const v = appliquerQualification(f, { id: 'Q1', mouvement: '', themes: [], caracteristiques: {} }, '2026-12-12');
  assert.equal(v.mouvement, null);
  assert.equal('caracteristiques' in v, false);
});

test('mouvements multiples : lecture des fiches et des qualifications, ancien format compris', () => {
  assert.deepEqual(mouvementsDeFiche({ mouvement: 'Baroque' }), ['Baroque']);
  assert.deepEqual(mouvementsDeFiche({ mouvements: ['Maniérisme', 'Baroque'], mouvement: 'Maniérisme' }), ['Maniérisme', 'Baroque']);
  assert.deepEqual(mouvementsDeFiche({ mouvements: [], mouvement: 'Baroque' }), ['Baroque']);
  assert.deepEqual(mouvementsDeFiche({ mouvement: 'Non déterminé' }), []);
  assert.deepEqual(mouvementsDeFiche({}), []);
  assert.deepEqual(mouvementsDeQualification({ mouvements: ['A', 'B'] }), ['A', 'B']);
  assert.deepEqual(mouvementsDeQualification({ mouvement: 'A' }), ['A']);
  assert.deepEqual(mouvementsDeQualification({}), []);
});
test('mouvements multiples : contrôle (liste, doublon, 3 au plus) et application', () => {
  const ctx = { ...CTX, vocabMouvements: ['A', 'B', 'C', 'D'] };
  assert.deepEqual(verifierQualification({ id: 'Q1', mouvements: ['A', 'B'] }, ctx), []);
  assert.deepEqual(verifierQualification({ id: 'Q1', mouvement: 'A' }, ctx), []);
  assert.deepEqual(verifierQualification({ id: 'Q1', mouvements: ['A', 'A'] }, ctx), ['mouvements : valeur en double']);
  assert.deepEqual(verifierQualification({ id: 'Q1', mouvements: ['A', 'B', 'C', 'D'] }, ctx), ['mouvements : 4 valeurs, 3 au plus']);
  assert.deepEqual(verifierQualification({ id: 'Q1', mouvements: ['A', 'Z'] }, ctx), ['mouvement hors liste : « Z »']);
  const n = appliquerQualification({ id: 'Q1', mouvement: null }, { id: 'Q1', mouvements: ['Maniérisme', 'Ecole vénitienne'] }, '2026-12-12');
  assert.deepEqual([n.mouvement, n.mouvements], ['Maniérisme', ['Maniérisme', 'Ecole vénitienne']]);
  const ancien = appliquerQualification({ id: 'Q1' }, { id: 'Q1', mouvement: 'Baroque' }, '2026-12-12');
  assert.deepEqual([ancien.mouvement, ancien.mouvements], ['Baroque', ['Baroque']]);
});

test('choisirLot : exclut les œuvres déjà proposées dans un autre lot', () => {
  const fiches = Array.from({ length: 10 }, (_, i) => ({ id: `Q${i + 1}`, image: 'x.jpg' }));
  const premier = choisirLot(fiches, 4, 'a');
  const second = choisirLot(fiches, 4, 'b', new Set(premier));
  assert.equal(second.length, 4);
  for (const id of second) assert.equal(premier.includes(id), false);
  assert.equal(choisirLot(fiches, 50, 'c', new Set(premier)).length, 6);
});
test('prochainNomLot : numéro suivant, au minimum lot2', () => {
  assert.equal(prochainNomLot([]), 'lot2');
  assert.equal(prochainNomLot(['test1']), 'lot2');
  assert.equal(prochainNomLot(['test1', 'lot2', 'lot7']), 'lot8');
});
