// Contexte d'authentification (repris du projet immobilier, AuthContext.jsx) :
// partage l'utilisateur connecte avec toutes les pages.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as api from "./api.js";

const ContexteAuth = createContext(null);

export function FournisseurAuth({ children }) {
  const [jeton, setJeton] = useState(api.lireJeton);
  const [utilisateur, setUtilisateur] = useState(null);
  // Un jeton deja present doit d'abord etre verifie par GET /auth/moi.
  const [verification, setVerification] = useState(() => Boolean(api.lireJeton()));

  const deconnexion = useCallback(() => {
    api.effacerJeton();
    setJeton(null);
    setUtilisateur(null);
  }, []);

  useEffect(() => { api.quandSessionExpiree(deconnexion); }, [deconnexion]);

  useEffect(() => {
    if (!jeton) { setVerification(false); return undefined; }
    let actif = true;
    api.moi()
      .then((u) => actif && setUtilisateur(u))
      .catch(() => actif && deconnexion())
      .finally(() => actif && setVerification(false));
    return () => { actif = false; };
  }, [jeton, deconnexion]);

  const connexion = useCallback(async (email, motDePasse) => {
    const r = await api.connexion(email, motDePasse);
    api.enregistrerJeton(r.access_token);
    setUtilisateur(r.utilisateur);
    setJeton(r.access_token);
  }, []);

  const inscription = useCallback(async (nom, email, motDePasse) => {
    await api.inscription(nom, email, motDePasse);
    await connexion(email, motDePasse); // inscription reussie : connexion automatique
  }, [connexion]);

  const valeur = useMemo(() => ({ utilisateur, verification, connexion, inscription, deconnexion }),
    [utilisateur, verification, connexion, inscription, deconnexion]);
  return <ContexteAuth.Provider value={valeur}>{children}</ContexteAuth.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(ContexteAuth);

/** Initiales pour l'avatar : « Zineb Baqloul » -> « ZB ». */
// eslint-disable-next-line react-refresh/only-export-components
export function initiales(nom = "") {
  return nom.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((m) => m[0].toUpperCase()).join("") || "?";
}
