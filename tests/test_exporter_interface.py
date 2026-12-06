"""Tests de T18 : donnees du tableau de bord de l'interface."""
import json

import pandas as pd

from src.commun import RACINE
from src.exporter_interface import construire, pipeline, statistiques

FICTIF = RACINE / "tests" / "donnees" / "fictif.csv"


def test_statistiques_coherentes():
    df = pd.read_csv(FICTIF)
    s = statistiques(df, min_forme=1)
    assert s["resume"]["n"] == len(df)
    assert s["resume"]["princeps"] + s["resume"]["generiques"] == len(df)
    assert sum(b["n"] for b in s["distribution"]) == len(df)
    medianes = [f["mediane"] for f in s["par_forme"]]
    assert medianes == sorted(medianes)


def test_tableau_json_valide_sans_nan():
    df = pd.read_csv(FICTIF)
    df.loc[0, "taux_remboursement"] = float("nan")
    tableau = construire(df)
    texte = json.dumps(tableau, allow_nan=False)   # echoue s'il reste un NaN
    assert len(tableau["medicaments"]) == len(df)
    assert tableau["medicaments"][0]["taux_remboursement"] is None
    assert "NaN" not in texte


def test_pipeline_reprend_les_etapes_dvc():
    etapes = pipeline()
    noms = [e["nom"] for e in etapes]
    assert noms[:2] == ["inspecter", "preparer"]
    assert all(e["commande"].startswith("python -m src.") for e in etapes)
    assert "data/prepared/train.csv" in next(e for e in etapes if e["nom"] == "preparer")["sorties"]


def test_parametres_sans_chemins_de_donnees_brutes():
    tableau = construire(pd.read_csv(FICTIF))
    assert tableau["parametres"]["qualite"]["metrique"] == "r2_log"
    assert "donnees" not in tableau["parametres"]
