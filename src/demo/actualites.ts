import { Artwork } from '../types/artwork';
import { Auteur, Cadrage, PhotoPublication, Publication } from '../publications/publications';

// Des publications FICTIVES pour travailler l'aspect visuel (fil du profil, « Contenu natif » des œuvres), en attendant de vrais
// utilisateurs. Rien n'est enregistré sur le téléphone ; pour tout retirer d'un coup, passer MODE_DEMO à false.

export const MODE_DEMO = true;

export interface ProfilDemo {
  id: string;
  prenom: string;
  /** Couleur de fond du rond qui porte l'initiale. */
  couleur: string;
  /** L'œuvre du catalogue qui sert de photo de profil. */
  portraitId: string;
}

export const PROFILS_DEMO: readonly ProfilDemo[] = [
  { id: 'armand', prenom: 'Armand', couleur: '#6C5CE7', portraitId: 'Q19911684' }, // Van Gogh au chapeau de paille
  { id: 'mathilde', prenom: 'Mathilde', couleur: '#D97A34', portraitId: 'Q2899286' }, // Berthe Morisot, par Manet
  { id: 'clement', prenom: 'Clément', couleur: '#2E9E6B', portraitId: 'Q2872715' }, // Claude Monet par lui-même
  { id: 'clara', prenom: 'Clara', couleur: '#C0392B', portraitId: 'Q185372' }, // La Jeune Fille à la perle
];

/** « il y a 12 min », « il y a 3 h », « hier », « il y a 4 jours », « il y a 2 semaines », « il y a 3 mois ». */
export function libelleIlYa(minutes: number): string {
  const m = Math.max(0, Math.floor(minutes));
  if (m < 1) return "à l'instant";
  if (m < 60) return `il y a ${m} min`;
  const heures = Math.floor(m / 60);
  if (heures < 24) return `il y a ${heures} h`;
  const jours = Math.floor(heures / 24);
  if (jours === 1) return 'hier';
  if (jours < 7) return `il y a ${jours} jours`;
  const semaines = Math.floor(jours / 7);
  if (jours < 30) return `il y a ${semaines} ${semaines > 1 ? 'semaines' : 'semaine'}`;
  return `il y a ${Math.floor(jours / 30)} mois`;
}

const HEURE = 60;
const JOUR = 24 * HEURE;

function auteurDemo(id: string, parId: ReadonlyMap<string, Artwork>): Auteur {
  const profil = PROFILS_DEMO.find((p) => p.id === id);
  return { nom: profil?.prenom ?? '?', photo: parId.get(profil?.portraitId ?? '')?.imageUrl };
}

interface Modele {
  id: string;
  auteur: string;
  lieu?: string;
  ilYaMinutes: number;
  /** Identifiants d'œuvres du catalogue, avec un cadrage pour un gros plan. */
  photos: Array<[id: string, cadrage?: Cadrage]>;
  legende: string;
  aimes: number;
  commentaires: Array<[auteur: string, texte: string]>;
}

const FIL: readonly Modele[] = [
  {
    id: 'd1',
    auteur: 'mathilde',
    lieu: "Musée d'Orsay",
    ilYaMinutes: 25,
    photos: [['Q683274'], ['Q1766454'], ['Q1857132'], ['Q152509']], // Bal du moulin de la Galette, Raboteurs, Vue de toits, Déjeuner sur l'herbe
    legende: 'Une belle matinée, presque personne dans les salles. À refaire absolument !',
    aimes: 14,
    commentaires: [
      ['clara', 'Tu me donnes envie d’y retourner.'],
      ['armand', 'Les Raboteurs en vrai, quel choc !'],
    ],
  },
  {
    id: 'd2',
    auteur: 'armand',
    ilYaMinutes: 3 * HEURE,
    photos: [['Q3877091'], ['Q3877091', { zoom: 2.4, x: 0.5, y: 0.75 }]], // Nymphéas blancs, puis les fleurs de près
    legende: 'Magnifique découverte que cette œuvre de Monet, je ne la connaissais pas du tout !',
    aimes: 22,
    commentaires: [['mathilde', 'Le pont japonais, ma période préférée.']],
  },
  {
    id: 'd3',
    auteur: 'clement',
    lieu: "Musée d'Orsay",
    ilYaMinutes: 26 * HEURE,
    photos: [['Q2974978']], // Clair de lune sur le port de Boulogne
    legende: 'On ne se lasse pas de cette lumière.',
    aimes: 9,
    commentaires: [],
  },
  {
    id: 'd4',
    auteur: 'clara',
    lieu: 'Musée du Louvre',
    ilYaMinutes: 2 * JOUR + 90,
    photos: [['Q11907350'], ['Q12418'], ['Q2872714']], // Delacroix au gilet vert, La Joconde, David
    legende: 'Visite spéciale portraits. Et oui, j’ai fait la queue pour elle aussi.',
    aimes: 31,
    commentaires: [
      ['clement', 'Alors, elle sourit ou pas ?'],
      ['armand', 'Le Delacroix est superbe.'],
    ],
  },
  {
    id: 'd5',
    auteur: 'armand',
    lieu: 'National Gallery, Londres',
    ilYaMinutes: 4 * JOUR,
    photos: [['Q2392901'], ['Q2392901', { zoom: 2.2, x: 0.5, y: 0.08 }]], // Portrait d'un homme de Van Eyck, puis le turban
    legende: 'Le détail du drapé, de près, est incroyable.',
    aimes: 17,
    commentaires: [['clara', 'Presque six siècles, et toujours aussi net…']],
  },
];

/** Le fil fictif, du plus récent au plus ancien. Une photo dont l'œuvre n'est plus au catalogue est simplement écartée. */
export function construireFilDemo(parId: ReadonlyMap<string, Artwork>): Publication[] {
  return FIL.map((m) => ({
    id: m.id,
    auteur: auteurDemo(m.auteur, parId),
    lieu: m.lieu,
    ilYaMinutes: m.ilYaMinutes,
    photos: m.photos.flatMap(([id, cadrage], i): PhotoPublication[] => {
      const oeuvre = parId.get(id);
      return oeuvre?.imageUrl ? [{ id: `${m.id}-${i}`, oeuvre, cadrage }] : [];
    }),
    legende: m.legende,
    aimes: m.aimes,
    commentaires: m.commentaires.map(([auteur, texte]) => ({ auteur: auteurDemo(auteur, parId), texte })),
  })).filter((p) => p.photos.length > 0);
}

/** Trois publications fictives sur une œuvre : vue en entier, en gros plan, et en carrousel. */
export function publicationsDemo(oeuvre: Artwork, parId: ReadonlyMap<string, Artwork>): Publication[] {
  if (!oeuvre.imageUrl) return [];
  const lieu = oeuvre.lieuConservation === 'À compléter' || oeuvre.lieuConservation.startsWith('http') ? undefined : oeuvre.lieuConservation;
  const photo = (id: string, cadrage?: Cadrage): PhotoPublication => ({ id, oeuvre, cadrage });
  return [
    {
      id: `${oeuvre.id}-n1`,
      auteur: auteurDemo('clara', parId),
      lieu,
      ilYaMinutes: 5 * HEURE,
      photos: [photo('a')],
      legende: 'Enfin vue en vrai ! Aucune reproduction ne lui rend justice.',
      aimes: 48,
      commentaires: [
        { auteur: auteurDemo('mathilde', parId), texte: 'La chance !' },
        { auteur: auteurDemo('clement', parId), texte: 'Elle est sur ma liste depuis des années.' },
      ],
    },
    {
      id: `${oeuvre.id}-n2`,
      auteur: auteurDemo('armand', parId),
      lieu,
      ilYaMinutes: 3 * JOUR,
      photos: [photo('a', { zoom: 2.4, x: 0.5, y: 0.35 })],
      legende: 'Prenez le temps de vous approcher.',
      aimes: 27,
      commentaires: [],
    },
    {
      id: `${oeuvre.id}-n3`,
      auteur: auteurDemo('mathilde', parId),
      lieu,
      ilYaMinutes: 12 * JOUR,
      photos: [photo('a', { zoom: 1.8, x: 0.15, y: 0.75 }), photo('b', { zoom: 1.8, x: 0.85, y: 0.2 }), photo('c')],
      legende: 'Trois façons de la regarder : en bas, en haut, puis d’un seul coup d’œil. Faites défiler.',
      aimes: 63,
      commentaires: [{ auteur: auteurDemo('clara', parId), texte: 'Je n’avais jamais remarqué ce détail.' }],
    },
  ];
}
