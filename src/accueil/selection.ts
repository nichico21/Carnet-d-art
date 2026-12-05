// Sélection éditoriale du bandeau « L'œuvre du jour » de l'accueil.
// Les deux listes sont facultatives : vides, le bandeau puise dans les œuvres validées du catalogue.

/**
 * Les œuvres que tu choisis pour le bandeau (identifiants du catalogue, par exemple "Q41264").
 * Chaque jour, trois d'entre elles sont tirées parmi cette liste, de façon stable pour la journée.
 * Une œuvre sans image ou à contenu sensible est ignorée.
 */
export const OEUVRES_CHOISIES: string[] = [];

/**
 * Le petit texte affiché sous le titre, œuvre par œuvre (identifiant : texte).
 * Sans texte ici, le bandeau reprend la première phrase de « Pourquoi ça compte », ou à défaut de la description.
 *
 * Exemple : Q41264: 'Un regard énigmatique qui traverse les siècles, entre intimité et mystère.',
 */
export const ACCROCHES_OEUVRES: Record<string, string> = {};
