import test from 'node:test';
import assert from 'node:assert/strict';
import { fusionnerOeuvres, lireExportOeuvres, requeteOeuvres } from '../lib-oeuvre-saisie.mjs';
import { extraireDonnees } from '../publier-donnees.mjs';

test('lireExportOeuvres : codes en début de ligne, commentaires et doublons ignorés, adresse Wikidata acceptée', () => {
  const r = lireExportOeuvres('# Œuvres (2026-12-12)\n```\nQ3589090 # Le Pont de l\'Europe — peinture\nq111\nQ3589090\nhttps://www.wikidata.org/wiki/Q222\nn\'importe quoi\n```');
  assert.deepEqual(r.qids, ['Q3589090', 'Q111', 'Q222']);
  assert.deepEqual(r.ignorees, ['n\'importe quoi']);
});

test('requeteOeuvres : refuse un identifiant qui n\'est pas Q…', () => {
  assert.throws(() => requeteOeuvres(['Q1', 'pas-un-qid']));
  assert.match(requeteOeuvres(['Q1', 'Q2']), /VALUES \?item \{ wd:Q1 wd:Q2 \}/);
});

const MUSEES = [{ nom: 'Musée d\'Orsay', ville: 'Paris', pays: 'France', wikidataId: 'Q23402' }];
const ligne = (qid, extra = {}) => ({ item: { value: `http://www.wikidata.org/entity/${qid}` }, ...extra });

test('fusionnerOeuvres : fusionne les lignes, musée du catalogue retrouvé par code ou par nom, raisons de refus', () => {
  const bindings = [
    ligne('Q1', { itemLabel: { value: 'Titre 1' }, creatorLabel: { value: 'Q5' }, image: { value: 'http://c/x.jpg' }, inception: { type: 'literal', value: '1876-01-01T00:00:00Z' }, collection: { value: 'http://www.wikidata.org/entity/Q23402' }, collectionLabel: { value: 'Q23402' } }),
    ligne('Q1', { genreLabel: { value: 'nu féminin' }, materialLabel: { value: 'huile' }, height: { value: '10' }, width: { value: '20' } }),
    ligne('Q2', { itemLabel: { value: 'Titre 2' }, creatorLabel: { value: 'Gustave Caillebotte' }, image: { value: 'https://c/y.jpg' }, collectionLabel: { value: 'Musée d\'Orsay' }, collection: { value: 'http://www.wikidata.org/entity/Q999' } }),
    ligne('Q3', { itemLabel: { value: 'Titre 3' }, image: { value: 'https://c/z.jpg' }, collection: { value: 'http://www.wikidata.org/entity/Q777' }, collectionLabel: { value: 'Musée inconnu' } }),
    ligne('Q4', { itemLabel: { value: 'Sans image' } }),
    ligne('Q5', { itemLabel: { value: 'Q5' }, image: { value: 'https://c/q.jpg' } }),
  ];
  const { brutes, refusees } = fusionnerOeuvres(bindings, ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6'], MUSEES);
  const parId = Object.fromEntries(brutes.map((b) => [b.wikidataId, b]));
  assert.equal(parId.Q1.artiste, 'Artiste inconnu');
  assert.equal(parId.Q1.annee, '1876');
  assert.equal(parId.Q1.image, 'https://c/x.jpg');
  assert.equal(parId.Q1.lieuConservation, 'Musée d\'Orsay');
  assert.equal(parId.Q1.ville, 'Paris');
  assert.equal(parId.Q1.contenuSensible, true);
  assert.equal(parId.Q1.hauteurCm, 10);
  assert.equal(parId.Q2.ville, 'Paris');            // retrouvé par le nom
  assert.equal(parId.Q2.artiste, 'Gustave Caillebotte');
  assert.equal(parId.Q3.lieuConservation, 'Musée inconnu');
  assert.equal(parId.Q3.ville, 'À compléter');
  assert.deepEqual(refusees.map((r) => r.qid), ['Q4', 'Q5', 'Q6']);
  assert.match(refusees[0].raison, /image/);
  assert.match(refusees[1].raison, /titre/);
  assert.match(refusees[2].raison, /introuvable/);
});

test('extraireDonnees : tableaux et objet FACETTES d\'un fichier généré', () => {
  const texte = 'import x;\nexport const ARTWORKS: Artwork[] = [\n  {\n    "id": "Q1"\n  }\n];\n\nexport interface F {\n  v: string;\n}\n\nexport const FACETTES = {\n  "artistes": [\n    {\n      "valeur": "A",\n      "nombre": 1\n    }\n  ]\n} as {\n  artistes: F[];\n};\n';
  const d = extraireDonnees(texte);
  assert.deepEqual(d.ARTWORKS, [{ id: 'Q1' }]);
  assert.deepEqual(d.FACETTES, { artistes: [{ valeur: 'A', nombre: 1 }] });
});
