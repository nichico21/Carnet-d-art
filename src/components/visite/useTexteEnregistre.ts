import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Un champ de texte qui s'enregistre tout seul : il reprend la valeur enregistrée une fois lue, puis enregistre après une pause de
 * frappe, en quittant le champ, et quand l'écran se ferme.
 */
export function useTexteEnregistre(valeurStockee: string, pret: boolean, enregistrer: (texte: string) => void, delai = 700) {
  const [texte, setTexte] = useState('');
  const [charge, setCharge] = useState(false);
  const [enregistre, setEnregistre] = useState(false);
  const texteRef = useRef('');
  const aEnvoyer = useRef(false);
  const enregistrerRef = useRef(enregistrer);
  enregistrerRef.current = enregistrer;

  useEffect(() => {
    if (pret && !charge) {
      setTexte(valeurStockee);
      texteRef.current = valeurStockee;
      setCharge(true);
    }
  }, [pret, charge, valeurStockee]);

  const envoyer = useCallback(() => {
    if (!aEnvoyer.current) return;
    aEnvoyer.current = false;
    enregistrerRef.current(texteRef.current);
    setEnregistre(true);
  }, []);

  useEffect(() => {
    if (!charge) return;
    const minuteur = setTimeout(envoyer, delai);
    return () => clearTimeout(minuteur);
  }, [texte, charge, envoyer, delai]);

  useEffect(
    () => () => {
      if (aEnvoyer.current) enregistrerRef.current(texteRef.current);
    },
    [],
  );

  const changer = (nouveau: string) => {
    texteRef.current = nouveau;
    aEnvoyer.current = true;
    setEnregistre(false);
    setTexte(nouveau);
  };

  return { texte, changer, envoyer, enregistre };
}
