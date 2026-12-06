import { createContext, useContext, useEffect, useState } from "react";

// Donnees du tableau de bord produites par python -m src.exporter_interface.
const Contexte = createContext({ etat: "chargement", tableau: null });

export function FournisseurDonnees({ children }) {
  const [valeur, setValeur] = useState({ etat: "chargement", tableau: null });
  useEffect(() => {
    fetch("/donnees/tableau.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((tableau) => setValeur({ etat: "pret", tableau }))
      .catch(() => setValeur({ etat: "absent", tableau: null }));
  }, []);
  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

export const useDonnees = () => useContext(Contexte);
