// Ce qu'on sait de chaque mouvement, écrit à la main. Les noms sont ceux de scripts/catalog/vocabularies/mouvements.json.
// Pour enrichir un mouvement, ajouter ici son illustration (identifiant d'une œuvre du catalogue) et ses textes.

export interface FicheMouvement {
  /** Années repères, approximatives (négatives avant notre ère). Elles servent aussi au tri chronologique. */
  debut?: number;
  /** Absente pour un mouvement toujours en cours. */
  fin?: number;
  foyers?: string;
  /** Identifiant de l'œuvre du catalogue qui l'illustre. */
  illustration?: string;
  /** Quelques phrases, pour l'onglet « En bref ». */
  resume?: string;
  /** Pour l'onglet « Description détaillée » : un paragraphe par élément. */
  description?: string[];
}

export const FICHES_MOUVEMENTS: Record<string, FicheMouvement> = {
  'Art byzantin': { debut: 330, fin: 1453, foyers: 'Empire byzantin' },
  'Art hellénistique': { debut: -323, fin: -31, foyers: 'Méditerranée orientale' },
  'Primitifs flamands': {
    debut: 1420,
    fin: 1520,
    foyers: 'Bruges, Gand, Bruxelles, Louvain',
    illustration: 'Q2392901', // Portrait d'un homme (autoportrait ?), Jan van Eyck
    resume:
      "Au XVe siècle, dans les riches villes des Pays-Bas bourguignons, des peintres portent la technique de l'huile à un degré de finesse inédit. Portraits, retables et scènes religieuses y gagnent une précision et une lumière nouvelles.",
    description: [
      "On appelle « primitifs flamands » les peintres actifs dans les anciens Pays-Bas au XVe siècle et au début du XVIe. Le mot « primitif » n'a rien de péjoratif : il désigne ceux qui viennent en premier.",
      "Ils n'ont pas inventé la peinture à l'huile, mais ils en ont transformé l'usage. En superposant de fines couches transparentes, les glacis, ils rendent l'éclat d'un bijou, le poids d'un tissu ou le grain d'une peau.",
      "Leurs commanditaires sont la cour de Bourgogne, l'Église, mais aussi des marchands et des banquiers. Le portrait devient un genre à part entière, souvent de trois quarts, le modèle se détachant sur un fond sombre.",
      "Jan van Eyck, Rogier van der Weyden, Robert Campin et Hans Memling en sont les grandes figures. Leur influence s'étend jusqu'en Italie, où leurs tableaux sont collectionnés.",
    ],
  },
  'Pré-Renaissance': { debut: 1280, fin: 1400, foyers: 'Florence, Sienne, Padoue' },
  Renaissance: {
    debut: 1400,
    fin: 1600,
    foyers: "Florence, Rome, Venise, puis toute l'Europe",
    illustration: 'Q186953', // L'École d'Athènes, Raphaël
    resume:
      "Née en Italie, la Renaissance puise dans l'Antiquité pour placer l'être humain au centre de l'art. Perspective, anatomie et étude de la nature renouvellent profondément la façon de représenter le monde.",
    description: [
      "La Renaissance commence à Florence au début du XVe siècle, puis gagne Rome, Venise et l'ensemble de l'Europe au XVIe. Elle accompagne l'humanisme, un courant de pensée qui relit les textes antiques et s'intéresse à la place de l'homme dans le monde.",
      "Les artistes mettent au point la perspective linéaire, qui construit un espace cohérent autour d'un point de fuite. Ils étudient l'anatomie, les proportions et la lumière, et réinterprètent les modèles grecs et romains.",
      "Le statut de l'artiste change aussi : longtemps considéré comme un artisan, il est peu à peu reconnu comme un créateur, soutenu par des princes, des papes et de grandes familles comme les Médicis.",
      "L'École d'Athènes, peinte par Raphaël au Vatican, résume cet idéal : les philosophes de l'Antiquité y sont réunis dans une architecture monumentale, autour de Platon et d'Aristote.",
    ],
  },
  'Renaissance à Venise': { debut: 1450, fin: 1600, foyers: 'Venise' },
  'Ecole vénitienne': { debut: 1450, fin: 1790, foyers: 'Venise' },
  'Haute Renaissance': { debut: 1490, fin: 1527, foyers: 'Rome, Florence' },
  'Renaissance en Europe du Nord': { debut: 1450, fin: 1600, foyers: 'Allemagne, anciens Pays-Bas' },
  Maniérisme: { debut: 1520, fin: 1600, foyers: 'Florence, Rome, Fontainebleau, Prague' },
  Baroque: { debut: 1600, fin: 1750, foyers: "Rome, puis toute l'Europe" },
  'Néo-baroque': { debut: 1860, fin: 1914, foyers: 'Europe' },
  Caravagisme: { debut: 1600, fin: 1650, foyers: 'Rome, Naples, Utrecht' },
  Classicisme: { debut: 1630, fin: 1715, foyers: 'France, Rome' },
  Gothique: { debut: 1140, fin: 1500, foyers: "France, puis toute l'Europe" },
  'Age d’or de l’art hollandais': { debut: 1600, fin: 1680, foyers: 'Amsterdam, Haarlem, Delft, Leyde' },
  'Peinture d’histoire': { debut: 1650, fin: 1880, foyers: 'Académies européennes' },
  'Art japonais de la période Edo': { debut: 1603, fin: 1868, foyers: 'Edo (Tokyo), Kyoto' },
  Rococo: { debut: 1720, fin: 1780, foyers: 'Paris, Venise, Allemagne du Sud' },
  'Néo-classicisme': {
    debut: 1750,
    fin: 1830,
    foyers: "Rome, Paris, puis toute l'Europe",
    illustration: 'Q1314013', // Les Sabines, Jacques-Louis David
    resume:
      "En réaction aux grâces légères du rococo, le néo-classicisme revient à l'Antiquité et à ses vertus. Dessin net, composition claire et sujets héroïques servent un art qui veut élever autant que plaire.",
    description: [
      "Le néo-classicisme apparaît au milieu du XVIIIe siècle. Les fouilles d'Herculanum et de Pompéi, ainsi que les écrits de l'historien de l'art Winckelmann, ravivent le goût pour la Grèce et la Rome antiques.",
      "Les artistes privilégient la ligne sur la couleur, des compositions en frise, des corps idéalisés et des sujets tirés de l'histoire ou de la mythologie. L'œuvre doit porter une leçon morale : courage, sacrifice, sens du devoir.",
      "En France, ce style accompagne la Révolution puis l'Empire. Jacques-Louis David en est le chef de file ; en sculpture, Antonio Canova en donne la version la plus admirée.",
      "Dans Les Sabines, achevé en 1799, David montre les femmes s'interposant entre Romains et Sabins. Après les violences de la Révolution, le tableau a été compris comme un appel à la réconciliation.",
    ],
  },
  Romantisme: { debut: 1780, fin: 1850, foyers: 'Allemagne, Royaume-Uni, France' },
  'Art académique': { debut: 1830, fin: 1900, foyers: 'Paris, Londres' },
  Orientalisme: { debut: 1800, fin: 1910, foyers: 'France, Royaume-Uni' },
  'Art japonais': { foyers: 'Japon' },
  'Pré-raphaélisme': { debut: 1848, fin: 1890, foyers: 'Londres' },
  Réalisme: { debut: 1840, fin: 1880, foyers: "France, puis toute l'Europe" },
  'Ecole de Barbizon': { debut: 1830, fin: 1870, foyers: 'Barbizon, forêt de Fontainebleau' },
  'Hudson River School': { debut: 1825, fin: 1875, foyers: 'New York, vallée de l’Hudson' },
  'Réalisme américain': { debut: 1870, fin: 1940, foyers: 'États-Unis' },
  Naturalisme: { debut: 1870, fin: 1900, foyers: 'France, Europe du Nord' },
  Esthétisme: { debut: 1860, fin: 1900, foyers: 'Londres' },
  Impressionnisme: {
    debut: 1870,
    fin: 1890,
    foyers: 'Paris, Argenteuil, Giverny, Normandie',
    illustration: 'Q3877091', // Nymphéas blancs, Claude Monet
    resume:
      "Les impressionnistes sortent de l'atelier pour peindre la lumière et l'instant. Touches visibles, couleurs claires et scènes de la vie moderne : leur peinture, d'abord moquée, a changé le regard sur l'art.",
    description: [
      "En 1874, un groupe d'artistes régulièrement refusés par le Salon officiel organise sa propre exposition à Paris. Un critique, Louis Leroy, se moque d'un tableau de Claude Monet, Impression, soleil levant : le mouvement y gagne son nom.",
      "Ces peintres cherchent à saisir une sensation fugitive plutôt qu'un sujet noble. Ils travaillent souvent en plein air, ce que facilitent la peinture en tube et le chemin de fer, et posent la couleur par petites touches juxtaposées.",
      "Leurs thèmes sont ceux de leur temps : bords de Seine, gares, cafés, jardins, danseuses. Monet, Renoir, Pissarro, Sisley, Degas et Berthe Morisot participent à plusieurs des huit expositions du groupe, jusqu'en 1886.",
      "Monet prolonge cette recherche toute sa vie. À Giverny, il fait aménager un bassin dont les nymphéas deviennent son grand motif, peint à toutes les heures et en toutes saisons.",
    ],
  },
  'Post-impressionnisme': { debut: 1886, fin: 1905, foyers: 'Paris, Arles, Pont-Aven, Aix-en-Provence' },
  Pointillisme: { debut: 1886, fin: 1906, foyers: 'Paris, Bruxelles' },
  Symbolisme: { debut: 1880, fin: 1910, foyers: 'France, Belgique, Europe centrale' },
  Synthétisme: { debut: 1888, fin: 1894, foyers: 'Pont-Aven, Le Pouldu' },
  'Art moderne': { debut: 1860, fin: 1970, foyers: 'Europe, États-Unis' },
  Modernisme: { debut: 1900, fin: 1960, foyers: 'Europe, États-Unis' },
  Primitivisme: { debut: 1890, fin: 1940, foyers: 'Paris, Dresde' },
  Japonisme: { debut: 1860, fin: 1910, foyers: 'Paris, Londres' },
  Luminisme: { debut: 1850, fin: 1875, foyers: 'États-Unis' },
  Tonalisme: { debut: 1880, fin: 1915, foyers: 'États-Unis' },
  'Art naïf': { debut: 1885, fin: 1950, foyers: 'France' },
  'Art nouveau': { debut: 1890, fin: 1910, foyers: 'Bruxelles, Paris, Nancy, Vienne' },
  Nabis: { debut: 1888, fin: 1900, foyers: 'Paris' },
  'Art Deco': { debut: 1920, fin: 1939, foyers: 'Paris, New York' },
  'Sécession viennoise': { debut: 1897, fin: 1918, foyers: 'Vienne' },
  Fauvisme: { debut: 1905, fin: 1910, foyers: 'Paris, Collioure' },
  'Ecole de Paris': { debut: 1905, fin: 1940, foyers: 'Montmartre, Montparnasse' },
  Expressionnisme: { debut: 1905, fin: 1930, foyers: 'Allemagne, Autriche' },
  'Expressionnisme allemand': { debut: 1905, fin: 1933, foyers: 'Dresde, Munich, Berlin' },
  Cubisme: { debut: 1907, fin: 1920, foyers: 'Paris' },
  Futurisme: { debut: 1909, fin: 1918, foyers: 'Milan' },
  Orphisme: { debut: 1912, fin: 1914, foyers: 'Paris' },
  Suprématisme: { debut: 1915, fin: 1925, foyers: 'Russie' },
  Constructivisme: { debut: 1915, fin: 1935, foyers: 'Russie' },
  'De Stijl': { debut: 1917, fin: 1931, foyers: 'Pays-Bas' },
  Dadaïsme: { debut: 1916, fin: 1923, foyers: 'Zurich, Berlin, New York, Paris' },
  'Nouvelle objectivité': { debut: 1918, fin: 1933, foyers: 'Allemagne' },
  'Nouveau réalisme': { debut: 1960, fin: 1970, foyers: 'France' },
  Bauhaus: { debut: 1919, fin: 1933, foyers: 'Weimar, Dessau, Berlin' },
  Surréalisme: { debut: 1924, fin: 1966, foyers: "Paris, puis l'international" },
  'Peinture métaphysique': { debut: 1911, fin: 1920, foyers: 'Ferrare, Paris' },
  'Art mexicain': { foyers: 'Mexique' },
  'La sculpture moderniste': { debut: 1900, fin: 1960, foyers: 'Europe, États-Unis' },
  'Expressionnisme abstrait': { debut: 1945, fin: 1965, foyers: 'New York' },
  'Peinture figurative européenne': { foyers: 'Europe' },
  'Pop art': { debut: 1955, fin: 1970, foyers: 'Londres, New York' },
  'Art contemporain': { debut: 1960, foyers: 'International' },
};
