import test from 'node:test';
import assert from 'node:assert/strict';
import { artistesExacts, decoderEntites, deviner, extraireMeta, ficheDepuisSaisie, lireExportVeille, slugifier, verifierSaisie } from '../lib-veille-saisie.mjs';

const SITES = [
  { domaine: 'arte.tv', nature: 'documentaire', source: 'Arte' },
  { domaine: 'radiofrance.fr', nature: 'podcast', source: 'Radio France', parChemin: { franceinter: 'France Inter' } },
];
const CTX = {
  natures: new Set(['podcast', 'video']), rubriques: new Set(['Artistes', 'Curiosités']), mouvements: new Set(['Impressionnisme']),
  pays: new Set(['France']), themes: new Set(['Paysage']), artistes: new Map([['claude monet', 'Claude Monet']]),
  oeuvresIds: new Set(['Q1']), museesIds: new Set(['musee-d-orsay']),
};

test('deviner : nature et source d\'après le site, et la chaîne Radio France d\'après le chemin', () => {
  assert.deepEqual(deviner('https://www.arte.tv/fr/videos/1/x/', SITES), { nature: 'documentaire', source: 'Arte' });
  assert.deepEqual(deviner('https://www.radiofrance.fr/franceinter/emission-x-42', SITES), { nature: 'podcast', source: 'France Inter' });
  assert.deepEqual(deviner('https://www.radiofrance.fr/franceculture/x', SITES), { nature: 'podcast', source: 'Radio France' });
  assert.deepEqual(deviner('https://blog.exemple.org/a', SITES), { nature: null, source: 'blog.exemple.org' });
  assert.deepEqual(deviner('pas une adresse', SITES), { nature: null, source: null });
});

test('extraireMeta : og:title, image, description, date ; repli sur <title>', () => {
  const m = extraireMeta('<head><title>Titre | Site</title><meta property="og:title" content="Un &eacute;t&eacute; &amp; Monet"><meta content="https://i/x.jpg" property="og:image"><meta name="description" content="Desc &#39;x&#39;"><meta property="article:published_time" content="2024-04-15T08:00:00Z"></head>');
  assert.deepEqual(m, { titre: 'Un été & Monet', imageUrl: 'https://i/x.jpg', description: "Desc 'x'", datePublication: '2024-04-15' });
  assert.equal(extraireMeta('<title>Seul</title>').titre, 'Seul');
  assert.deepEqual(extraireMeta(''), { titre: null, imageUrl: null, description: null, datePublication: null });
});

test('slugifier et décodage', () => {
  assert.equal(slugifier('Claude Monet : l\'été à Giverny !'), 'claude-monet-l-ete-a-giverny');
  assert.equal(slugifier('x'.repeat(100)).length, 60);
  assert.equal(decoderEntites('a&nbsp;&nbsp;b'), 'a b');
});

test('lireExportVeille : une ligne par contenu, doublons d\'adresse fusionnés, lignes illisibles signalées', () => {
  const { saisies, erreurs } = lireExportVeille('# Veille\n```\n{"url":"https://a.fr/1","nature":"podcast"}\n{"url":"https://a.fr/1","nature":"video"}\n{pas du json}\n{"nature":"x"}\n```');
  assert.equal(saisies.length, 1);
  assert.equal(saisies[0].nature, 'video');
  assert.equal(erreurs.length, 2);
});

test('verifierSaisie : valide, refus de ce qui est hors liste, avertissement pour un artiste inconnu', () => {
  const bonne = { url: 'https://a.fr/1', nature: 'podcast', rubrique: 'Artistes', artistes: ['Claude  Monet', 'Inconnu'], mouvements: ['Impressionnisme'], pays: ['France'], themes: ['Paysage'], oeuvres: ['Q1'], musees: ['musee-d-orsay'] };
  const r = verifierSaisie(bonne, CTX);
  assert.deepEqual(r.erreurs, []);
  assert.equal(r.avertissements.length, 1);
  const mauvaise = verifierSaisie({ url: 'ftp://x', nature: 'cinema', rubrique: 'Autre', mouvements: ['Zzz'], pays: ['Mars'], themes: ['T'], oeuvres: ['Q9'], musees: ['m'], lieux: 'Paris' }, CTX);
  assert.equal(mauvaise.erreurs.length, 9);
});

test('artistesExacts : orthographe du catalogue, sans doublon', () => {
  assert.deepEqual(artistesExacts(['claude monet', 'Claude Monet', 'Autre'], CTX.artistes), ['Claude Monet', 'Autre']);
});

test('ficheDepuisSaisie : tous les champs dans l\'ordre, curation remplie, statut valide', () => {
  const champs = ['id', 'titre', 'type', 'source', 'url', 'imageUrl', 'duree', 'datePublication', 'dateAjout', 'compteurConsultations', 'themesLies', 'statut', 'rubrique', 'pays', 'lieux', 'description', 'artistes', 'mouvements', 'museesIds', 'oeuvresLiees', 'etiquetagePar']
    .map((nom) => ({ nom, type: ['themesLies', 'pays', 'artistes', 'mouvements'].includes(nom) ? 'vocabulaire_liste' : ['lieux', 'museesIds', 'oeuvresLiees'].includes(nom) ? 'liste_libre' : 'string', source: nom === 'dateAjout' || nom === 'statut' ? 'systeme' : 'collecte' }));
  const f = ficheDepuisSaisie({ url: 'https://a.fr/1', nature: 'podcast', rubrique: 'Artistes', source: 'France Inter', artistes: ['claude monet'], lieux: ['Le Havre'] },
    { titre: 'T', imageUrl: 'https://i', description: 'D', datePublication: '2024-01-01' }, 't', champs, CTX.artistes, '2026-12-12');
  assert.deepEqual(Object.keys(f), champs.map((c) => c.nom));
  assert.equal(f.statut, 'valide');
  assert.equal(f.description, 'D');
  assert.deepEqual(f.artistes, ['Claude Monet']);
  assert.deepEqual(f.lieux, ['Le Havre']);
  assert.equal(f.compteurConsultations, 0);
  const g = ficheDepuisSaisie({ url: 'https://a.fr/1', nature: 'video', rubrique: 'Curiosités', description: 'Perso' }, { titre: 'T', description: 'D' }, 't', champs, CTX.artistes, '2026-12-12');
  assert.equal(g.description, 'Perso');
  assert.equal(g.source, null);
});
