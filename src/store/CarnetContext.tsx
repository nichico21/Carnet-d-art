import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { calculerSerie, jourISO } from '../games/progression';

const STORAGE_KEY = '@carnet-d-art/carnet-v1';

interface JeuxState {
  xp: number;
  parties: number;
  serie: number;
  dernierJourJoue: string | null;
  meilleursScores: Record<string, number>;
}

interface CarnetState {
  notes: Record<string, number>;
  favoris: Record<string, boolean>;
  expositionNotes: Record<string, number>;
  expositionsFavorites: Record<string, boolean>;
  artistesFavoris: Record<string, boolean>;
  veilleEnregistres: Record<string, boolean>;
    veilleConsommes: Record<string, boolean>;
    veilleDerniereConsultationId: string | null;
  datesAjout: Record<string, number>;
  jeux: JeuxState;
}

interface CarnetContextValue extends CarnetState {
  pret: boolean;
  setNote: (artworkId: string, note: number) => void;
  toggleFavori: (artworkId: string) => void;
  setExpositionNote: (expositionId: string, note: number) => void;
  toggleExpositionFavori: (expositionId: string) => void;
  toggleArtisteFavori: (artisteId: string) => void;
  toggleVeilleEnregistre: (contenuId: string) => void;
    toggleVeilleConsomme: (contenuId: string) => void;
  setVeilleDerniereConsultation: (contenuId: string) => void;
  enregistrerPartie: (jeuId: string, score: number, xpGagne: number) => void;
}

const CarnetContext = createContext<CarnetContextValue | null>(null);

const JEUX_PAR_DEFAUT: JeuxState = {
  xp: 0,
  parties: 0,
  serie: 0,
  dernierJourJoue: null,
  meilleursScores: {},
};

export function CarnetProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CarnetState>({
    notes: {},
    favoris: {},
    expositionNotes: {},
    expositionsFavorites: {},
    artistesFavoris: {},
    veilleEnregistres: {},
        veilleConsommes: {},
        veilleDerniereConsultationId: null,
    datesAjout: {},
    jeux: JEUX_PAR_DEFAUT,
  });
  const [pret, setPret] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw);
          setState((prev) => ({
            ...prev,
            ...parsed,
            jeux: { ...prev.jeux, ...(parsed.jeux ?? {}) },
          }));
        }
      })
      .finally(() => setPret(true));
  }, []);

  useEffect(() => {
    if (!pret) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state, pret]);

  const value = useMemo<CarnetContextValue>(
    () => ({
      ...state,
      pret,
      setNote: (artworkId, note) =>
        setState((prev) => ({ ...prev, notes: { ...prev.notes, [artworkId]: note } })),
            toggleFavori: (artworkId) =>
        setState((prev) => {
          const devientFavori = !prev.favoris[artworkId];
          return {
            ...prev,
            favoris: { ...prev.favoris, [artworkId]: devientFavori },
            // on retient quand l'œuvre a été ajoutée (pour « Dernières œuvres ajoutées » du profil)
            datesAjout: devientFavori ? { ...prev.datesAjout, [artworkId]: Date.now() } : prev.datesAjout,
          };
        }),
      setExpositionNote: (expositionId, note) =>
        setState((prev) => ({
          ...prev,
          expositionNotes: { ...prev.expositionNotes, [expositionId]: note },
        })),
      toggleExpositionFavori: (expositionId) =>
        setState((prev) => ({
          ...prev,
          expositionsFavorites: {
            ...prev.expositionsFavorites,
            [expositionId]: !prev.expositionsFavorites[expositionId],
          },
        })),
      toggleArtisteFavori: (artisteId) =>
        setState((prev) => ({
          ...prev,
          artistesFavoris: { ...prev.artistesFavoris, [artisteId]: !prev.artistesFavoris[artisteId] },
        })),
      toggleVeilleEnregistre: (contenuId) =>
        setState((prev) => ({
          ...prev,
          veilleEnregistres: {
            ...prev.veilleEnregistres,
            [contenuId]: !prev.veilleEnregistres[contenuId],
          },
        })),
            toggleVeilleConsomme: (contenuId) =>
        setState((prev) => ({
          ...prev,
          veilleConsommes: {
            ...prev.veilleConsommes,
            [contenuId]: !prev.veilleConsommes[contenuId],
          },
        })),
        setVeilleDerniereConsultation: (contenuId) =>
        setState((prev) => ({ ...prev, veilleDerniereConsultationId: contenuId })),
      enregistrerPartie: (jeuId, score, xpGagne) =>
        setState((prev) => {
          const aujourdhui = jourISO();
          return {
            ...prev,
            jeux: {
              xp: prev.jeux.xp + xpGagne,
              parties: prev.jeux.parties + 1,
              serie: calculerSerie(prev.jeux.serie, prev.jeux.dernierJourJoue, aujourdhui),
              dernierJourJoue: aujourdhui,
              meilleursScores: {
                ...prev.jeux.meilleursScores,
                [jeuId]: Math.max(prev.jeux.meilleursScores[jeuId] ?? 0, score),
              },
            },
          };
        }),
    }),
    [state, pret],
  );

  return <CarnetContext.Provider value={value}>{children}</CarnetContext.Provider>;
}

export function useCarnet() {
  const ctx = useContext(CarnetContext);
  if (!ctx) throw new Error('useCarnet doit être utilisé sous CarnetProvider');
  return ctx;
}
