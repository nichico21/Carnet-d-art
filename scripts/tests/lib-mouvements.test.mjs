import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { anneeDe, anneeWikidata, construireTable, departager, normaliser, proposerMouvement } from '../lib-mouvements.mjs';
import { collecterPropositions, lireEntites } from '../proposer-mouvements.mjs';

const ici = path.dirname(fileURLToPath(import.meta.url));
const lire = (...p) => JSON.parse(fs.readFileSync(path.join(ici, '..', 'catalog', ...p), 'utf-8'));
const VOCAB = lire('vocabularies', 'mouvements.json');
const PERIODES = lire('registres', 'mouvements_periodes.json');
const TABLE = construireTable(lire('registres', 'mouvements_wikidata.json'), VOCAB);

test('chaque période décrit un mouvement du vocabulaire, début < fin', () => {
  const noms = Object.keys(PERIODES).filter((k) => !k.startsWith('_'));
  for (const n of noms) {
    assert.ok(VOCAB.includes(n), `« ${n} » n'est plus dans vocabularies/mouvements.json`);
    assert.ok(PERIODES[n][0] < PERIODES[n][1], n);
  }
});
test('la table mène toujours à un nom du vocabulaire', () => {
  for (const v of TABLE.values()) assert.ok(VOCAB.includes(v), v);
});
test('normaliser, anneeDe, anneeWikidata', () => {
  assert.equal(normaliser('  Néo-Classicisme !'), 'neo classicisme');
  assert.equal(normaliser(undefined), '');
  assert.equal(anneeDe('1889'), 1889);
  assert.equal(anneeDe('vers 1650'), 1650);
  assert.equal(anneeDe('1503-1519'), 1503);
  assert.equal(anneeDe('-450'), -450);
  assert.equal(anneeDe('XIXe siècle'), null);
  assert.equal(anneeDe(null), null);
  assert.equal(anneeDe('12345'), null);
  assert.equal(anneeWikidata({ time: '+1889-00-00T00:00:00Z' }), 1889);
  assert.equal(anneeWikidata({ time: '-0450-00-00T00:00:00Z' }), -450);
  assert.equal(anneeWikidata(undefined), null);
});
test('departager : période contenant l\'année, sinon la plus proche, puis la plus courte', () => {
  assert.deepEqual(departager(['Art moderne', 'Impressionnisme', 'Fauvisme'], 1890, PERIODES), ['Impressionnisme', 'Art moderne', 'Fauvisme']);
  assert.deepEqual(departager(['Baroque', 'Rococo'], 1725, PERIODES), ['Rococo', 'Baroque']); // les deux conviennent : le plus précis d'abord
  assert.deepEqual(departager(['Impressionnisme', 'Cubisme'], null, PERIODES), ['Cubisme', 'Impressionnisme']); // sans date : période la plus courte d'abord
});
test('proposerMouvement : œuvre prioritaire, confiance selon l\'ambiguïté', () => {
  const p = proposerMouvement({ libellesOeuvre: ['impressionnisme', 'Impressionism', 'Impressionnisme fantaisiste'], libellesArtiste: ['Fauvisme'], annee: 1874 }, TABLE, PERIODES);
  assert.equal(p.propose, 'Impressionnisme');
  assert.equal(p.source, 'oeuvre');
  assert.equal(p.confiance, 'haute');
  assert.deepEqual(p.nonReconnus, ['Impressionnisme fantaisiste']);
});
test('proposerMouvement : plusieurs mouvements sur l\'œuvre -> moyenne, date départage', () => {
  const p = proposerMouvement({ libellesOeuvre: ['baroque', 'maniérisme'], annee: 1620 }, TABLE, PERIODES);
  assert.equal(p.propose, 'Baroque');
  assert.equal(p.confiance, 'moyenne');
  assert.deepEqual(p.autres, ['Maniérisme']);
});
test('proposerMouvement : repli sur l\'artiste', () => {
  assert.deepEqual(
    { ...proposerMouvement({ libellesArtiste: ['impressionnisme'], annee: 1880 }, TABLE, PERIODES), nonReconnus: undefined },
    { propose: 'Impressionnisme', source: 'artiste', confiance: 'moyenne', autres: [], nonReconnus: undefined });
  const hors = proposerMouvement({ libellesArtiste: ['impressionnisme'], annee: 1500 }, TABLE, PERIODES);
  assert.equal(hors.confiance, 'faible'); // l'œuvre date d'avant le mouvement
  const sansDate = proposerMouvement({ libellesArtiste: ['impressionnisme'] }, TABLE, PERIODES);
  assert.equal(sansDate.confiance, 'faible');
  const deux = proposerMouvement({ libellesArtiste: ['impressionnisme', 'post-impressionnisme'], annee: 1890 }, TABLE, PERIODES);
  assert.equal(deux.confiance, 'faible');
  assert.equal(deux.propose, 'Post-impressionnisme');
});
test('proposerMouvement : rien', () => {
  assert.deepEqual(proposerMouvement({}, TABLE, PERIODES), { propose: null, source: null, confiance: null, autres: [], nonReconnus: [] });
  assert.equal(proposerMouvement({ libellesOeuvre: ['mouvement inconnu'] }, TABLE, PERIODES).propose, null);
});

// --- lecture de Wikidata, avec un faux serveur ------------------------------------------------
const revendication = (id, rang = 'normal') => ({ rank: rang, mainsnak: { snaktype: 'value', datavalue: { value: { id } } } });
const FAUX = {
  Q1: { claims: { P135: [revendication('Q40')], P170: [revendication('Q10')], P571: [{ rank: 'normal', mainsnak: { datavalue: { value: { time: '+1874-00-00T00:00:00Z' } } } }] } },
  Q2: { claims: { P170: [revendication('Q10')] } },
  Q3: { claims: { P170: [{ rank: 'normal', mainsnak: { snaktype: 'somevalue' } }], P135: [revendication('Q41', 'deprecated')] } },
  Q10: { claims: { P135: [revendication('Q40'), revendication('Q42')] } },
  Q40: { labels: { fr: { value: 'impressionnisme' }, en: { value: 'Impressionism' } } },
  Q42: { labels: { fr: { value: 'mouvement exotique' } } },
};
function fauxFetch(appels) {
  return async (url) => {
    const ids = new URL(url).searchParams.get('ids').split('|');
    appels.push({ ids, props: new URL(url).searchParams.get('props') });
    return { entities: Object.fromEntries(ids.map((id) => [id, FAUX[id] ?? { id, missing: '' }])) };
  };
}
test('lireEntites : lots de 50, doublons retirés, entités absentes ignorées', async () => {
  const appels = [];
  const ids = Array.from({ length: 120 }, (_, i) => `Q${100 + i}`);
  const r = await lireEntites([...ids, ...ids, 'Q1'], 'claims', fauxFetch(appels), 0);
  assert.deepEqual(appels.map((a) => a.ids.length), [50, 50, 21]);
  assert.deepEqual(Object.keys(r), ['Q1']);
});
test('collecterPropositions : œuvre, artiste, entrées incomplètes, mouvements non reconnus', async () => {
  const appels = [];
  const fiches = [{ id: 'Q1', titre: 'A', artiste: 'X' }, { id: 'Q2', titre: 'B', annee: '1880' }, { id: 'Q3', titre: 'C' }, { id: 'Q404', titre: 'D' }];
  const { propositions, nonReconnus } = await collecterPropositions(fiches, fauxFetch(appels), TABLE, PERIODES, 0);
  assert.equal(propositions.Q1.propose, 'Impressionnisme');
  assert.equal(propositions.Q1.source, 'oeuvre');
  assert.equal(propositions.Q1.annee, 1874);
  assert.equal(propositions.Q2.source, 'artiste');
  assert.equal(propositions.Q2.propose, 'Impressionnisme');
  assert.equal(propositions.Q2.confiance, 'moyenne'); // un seul mouvement reconnu pour l'artiste, et l'œuvre (1880) est dans sa période
  assert.equal(propositions.Q3.propose, null);       // créateur « valeur inconnue », mouvement déprécié ignoré
  assert.equal(propositions.Q404.introuvableSurWikidata, true);
  assert.equal(nonReconnus.get('mouvement exotique'), 2); // signalé pour chaque œuvre dont l'artiste le porte (Q1 et Q2)
  assert.deepEqual(appels.map((a) => a.props), ['claims', 'claims', 'labels']);
});
