const nf = (d) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: d, minimumFractionDigits: d });

export const dh = (v, d = 2) => (v === null || v === undefined || Number.isNaN(v) ? "–" : `${nf(d).format(v)} DH`);
export const nombre = (v, d = 0) => (v === null || v === undefined ? "–" : nf(d).format(v));
export const pct = (v, d = 1) => (v === null || v === undefined ? "–" : `${nf(d).format(v)} %`);
export const signe = (v, d = 2) => (v > 0 ? "+" : v < 0 ? "−" : "") + nf(d).format(Math.abs(v));

export const NOMS_VARIABLES = {
  dci: "Molécule", forme: "Forme", statut: "Statut", dosage_valeur: "Dosage",
  dosage_unite: "Unité de dosage", nb_unites: "Unités / boîte", taux_remboursement: "Remboursement",
};
export const nomVariable = (v) => NOMS_VARIABLES[v] || v;

export const NOMS_MODELES = {
  reference: "Référence", foret: "Forêt aléatoire", lineaire: "Ridge",
  "flaml-10s": "FLAML 10 s", "flaml-30s": "FLAML 30 s", "flaml-60s": "FLAML 60 s", "flaml-120s": "FLAML 120 s",
};
export const nomModele = (m) => NOMS_MODELES[m] || m;
