import { useSyncExternalStore } from 'react';

// Ce que l'utilisateur fait sur les publications (aimer, republier, enregistrer, commenter). Les publications étant fictives pour
// l'instant, rien n'est écrit sur le téléphone : tout est oublié à la fermeture de l'application.

export interface Reaction {
  aime: boolean;
  republie: boolean;
  enregistre: boolean;
  commentaires: string[];
}

const AUCUNE: Reaction = { aime: false, republie: false, enregistre: false, commentaires: [] };

let reactions: Record<string, Reaction> = {};
const ecouteurs = new Set<() => void>();

const lire = () => reactions;
const abonner = (ecouteur: () => void) => {
  ecouteurs.add(ecouteur);
  return () => {
    ecouteurs.delete(ecouteur);
  };
};
const modifier = (id: string, f: (r: Reaction) => Partial<Reaction>) => {
  const avant = reactions[id] ?? AUCUNE;
  reactions = { ...reactions, [id]: { ...avant, ...f(avant) } };
  ecouteurs.forEach((e) => e());
};

export function useReaction(id: string) {
  const reaction = useSyncExternalStore(abonner, lire, lire)[id] ?? AUCUNE;
  return {
    reaction,
    basculer: (champ: 'aime' | 'republie' | 'enregistre') => modifier(id, (r) => ({ [champ]: !r[champ] })),
    aimer: () => modifier(id, () => ({ aime: true })),
    commenter: (texte: string) => modifier(id, (r) => ({ commentaires: [...r.commentaires, texte] })),
  };
}
