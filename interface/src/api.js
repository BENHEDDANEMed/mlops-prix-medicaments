// Appels a l'API FastAPI (T17) via /api : l'adresse reelle vient de API_URL (Vite ou nginx).
const BASE = "/api";

// Jeton de session (repris du projet immobilier) : conserve dans localStorage, survit a F5.
const CLE_JETON = "prixmed-jeton";
export const lireJeton = () => localStorage.getItem(CLE_JETON);
export const enregistrerJeton = (jeton) => localStorage.setItem(CLE_JETON, jeton);
export const effacerJeton = () => localStorage.removeItem(CLE_JETON);
// Appele sur 401 : le fournisseur d'authentification renvoie alors vers /connexion.
let surSessionExpiree = () => {};
export const quandSessionExpiree = (f) => { surSessionExpiree = f; };

async function appeler(chemin, options = {}, delai = 8000) {
  const controle = new AbortController();
  const minuteur = setTimeout(() => controle.abort(), delai);
  try {
    const jeton = lireJeton();
    const entetes = { ...(options.headers ?? {}), ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}) };
    const reponse = await fetch(BASE + chemin, { ...options, headers: entetes, signal: controle.signal });
    const json = await reponse.json().catch(() => null);
    if (reponse.status === 401 && jeton) surSessionExpiree();
    if (!reponse.ok) {
      const detail = json?.detail;
      throw new Error(
        Array.isArray(detail) ? detail.map((d) => d.msg).join(" ; ") : detail || `Erreur ${reponse.status}`,
      );
    }
    return json;
  } catch (e) {
    if (e.name === "AbortError") throw new Error("L'API ne répond pas (délai dépassé).");
    if (e instanceof TypeError) throw new Error("API injoignable : vérifiez API_URL.");
    throw e;
  } finally {
    clearTimeout(minuteur);
  }
}

const enJson = (corps) => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(corps),
});

export const sante = () => appeler("/health", {}, 4000);
export const predire = (medicament) => appeler("/predict", enJson(medicament));
export const expliquer = (medicament) => appeler("/explain", enJson(medicament));

export const connexion = (email, mot_de_passe) => appeler("/auth/connexion", enJson({ email, mot_de_passe }));
export const inscription = (nom, email, mot_de_passe) => appeler("/auth/inscription", enJson({ nom, email, mot_de_passe }));
export const moi = () => appeler("/auth/moi", {}, 4000);

// Corps attendu par l'API : les 7 variables du contrat (T3).
export function versEntree(m) {
  const nombre = (v) => (v === "" || v === null || v === undefined ? null : Number(v));
  return {
    dci: m.dci, forme: m.forme, statut: m.statut,
    dosage_valeur: nombre(m.dosage_valeur), dosage_unite: m.dosage_unite || null,
    nb_unites: nombre(m.nb_unites), taux_remboursement: nombre(m.taux_remboursement),
  };
}
