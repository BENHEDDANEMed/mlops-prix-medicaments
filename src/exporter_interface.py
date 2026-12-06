"""T18 : prepare les donnees du tableau de bord de l'interface (interface/public/donnees/tableau.json).

Le prix estime et l'explication d'un medicament viennent de l'API (/predict, /explain).
Ce fichier contient le reste : statistiques des prix, metriques des modeles, prix anormaux,
explications globales et liste des medicaments pour la recherche.
Le fichier produit n'est pas versionne (ENF-06 : aucune donnee dans Git).

Usage : python -m src.exporter_interface
"""
from __future__ import annotations

import json
import math

import numpy as np
import pandas as pd
import yaml

from src.commun import PARAMS, RACINE

RAPPORTS = RACINE / PARAMS["modeles"]["rapports"]
SORTIE = RACINE / "interface" / "public" / "donnees" / "tableau.json"
COLONNES = ["code", "nom", "dci", "forme", "statut", "dosage_valeur", "dosage_unite",
            "nb_unites", "taux_remboursement", "ppv"]


def _lire_json(nom: str):
    chemin = RAPPORTS / nom
    return json.loads(chemin.read_text(encoding="utf-8")) if chemin.exists() else None


def _propre(valeur):
    """Valeurs JSON valides : pas de NaN ni de types numpy."""
    if isinstance(valeur, dict):
        return {k: _propre(v) for k, v in valeur.items()}
    if isinstance(valeur, list):
        return [_propre(v) for v in valeur]
    if isinstance(valeur, (np.integer,)):
        return int(valeur)
    if isinstance(valeur, (float, np.floating)):
        return None if math.isnan(valeur) else round(float(valeur), 4)
    return valeur


def statistiques(df: pd.DataFrame, min_forme: int = 90) -> dict:
    ppv = df["ppv"]
    log = np.log10(ppv)
    bords = np.arange(np.floor(log.min() * 10) / 10, log.max() + 0.1, 0.1)
    comptes, bords = np.histogram(log, bins=bords)
    formes = (df.groupby("forme")["ppv"].agg(["count", "median", "mean"])
              .query("count >= @min_forme").sort_values("median"))
    statut = df.groupby("statut")["ppv"].agg(["count", "median", "mean"])
    return {
        "resume": {"n": len(df), "princeps": int((df["statut"] == "P").sum()),
                   "generiques": int((df["statut"] == "G").sum()),
                   "mediane": ppv.median(), "moyenne": ppv.mean(), "min": ppv.min(), "max": ppv.max(),
                   "n_formes": df["forme"].nunique(), "n_molecules": df["dci"].nunique()},
        "distribution": [{"log10_min": b, "prix_min": 10 ** b, "prix_max": 10 ** (b + 0.1), "n": int(c)}
                         for b, c in zip(bords[:-1], comptes)],
        "par_forme": [{"forme": f, "n": int(r["count"]), "mediane": r["median"], "moyenne": r["mean"]}
                      for f, r in formes.iterrows()],
        "par_statut": [{"statut": s, "n": int(r["count"]), "mediane": r["median"], "moyenne": r["mean"]}
                       for s, r in statut.iterrows()],
    }


def anomalies(limite: int = 5000) -> dict | None:
    chemin = RAPPORTS / "prix_anormaux.csv"
    if not chemin.exists():
        return None
    a = pd.read_csv(chemin)
    return {"total": len(a), "par_methode": a["methodes"].value_counts().to_dict(),
            "cas": a.head(limite).to_dict(orient="records")}


def pipeline(chemin=RACINE / "dvc.yaml") -> list[dict]:
    """Etapes DVC dans l'ordre du fichier : commande, entrees, sorties (page « Pipeline MLOps »)."""
    if not chemin.exists():
        return []
    etapes = yaml.safe_load(chemin.read_text(encoding="utf-8")).get("stages", {})

    def chemins(liste):
        return [next(iter(x)) if isinstance(x, dict) else x for x in liste or []]

    return [{"nom": nom, "commande": e.get("cmd"), "entrees": chemins(e.get("deps")),
             "sorties": chemins(e.get("outs")) + chemins(e.get("metrics")) + chemins(e.get("plots"))}
            for nom, e in etapes.items()]


SECTIONS_PARAMETRES = ["variables", "modeles", "automl", "qualite", "anomalies", "explication", "preparation"]


def construire(df: pd.DataFrame) -> dict:
    metriques = _lire_json("metrics.json")
    return _propre({
        "statistiques": statistiques(df),
        "metriques": metriques,
        "qualite": PARAMS["qualite"],
        "budget_flaml": _lire_json("budget_flaml.json"),
        "explications": _lire_json("explications.json"),
        "lime": _lire_json("lime_stabilite.json"),
        "anomalies": anomalies(),
        "fil_rouge": PARAMS["fil_rouge"],
        "parametres": {k: PARAMS[k] for k in SECTIONS_PARAMETRES if k in PARAMS},
        "pipeline": pipeline(),
        "medicaments": df[COLONNES].to_dict(orient="records"),
    })


def main() -> dict:
    df = pd.read_csv(RACINE / PARAMS["preparation"]["complet"])
    tableau = construire(df)
    SORTIE.parent.mkdir(parents=True, exist_ok=True)
    SORTIE.write_text(json.dumps(tableau, ensure_ascii=False), encoding="utf-8")
    print(f"{SORTIE} : {len(df)} medicaments, "
          f"{(tableau['anomalies'] or {}).get('total', 0)} prix anormaux")
    return tableau


if __name__ == "__main__":
    main()
