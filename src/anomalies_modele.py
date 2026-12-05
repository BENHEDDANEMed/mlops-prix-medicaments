"""T12 : prix anormaux selon le modele, puis rapport fusionne avec la methode des equivalents (T11).

Methode 2 (EF-19) : chaque medicament est predit par un modele qui ne l'a PAS vu
(validation croisee en plis_cv plis). Un modele qui a appris un prix le recopie et ne
peut plus le trouver anormal. rapport_modele = PPV reel / prix predit.

Rapport (EF-20) : reports/prix_anormaux.csv, colonne « methodes » = equivalents,
modele ou les deux ; les cas signales par les deux methodes en tete.

Usage :
    python -m src.anomalies_modele            # data/prepared/complet.csv
    python -m src.anomalies_modele --fictif   # jeu fictif avec un prix multiplie par 10
"""
from __future__ import annotations

import argparse

import numpy as np
import pandas as pd
from sklearn.model_selection import KFold, cross_val_predict

from src.anomalies import rapport_equivalents
from src.commun import PARAMS, RACINE, separer_X_y
from src.modeles import construire_modeles

COLONNES_RAPPORT = [
    "methodes", "code", "nom", "dci", "dosage", "dosage_unite", "forme", "nb_unites", "statut",
    "ppv", "prix_predit", "rapport_modele", "nb_equivalents", "rapport_equivalents",
]


def predictions_hors_echantillon(df: pd.DataFrame, plis: int, graine: int) -> np.ndarray:
    """Prix predit pour chaque ligne par une foret entrainee sans cette ligne."""
    X, y = separer_X_y(df)
    modele = construire_modeles(graine)["foret"]
    return cross_val_predict(modele, X, y, cv=KFold(plis, shuffle=True, random_state=graine))


def rapport_modele(df: pd.DataFrame, seuil: float, plis: int, graine: int) -> pd.DataFrame:
    """Ajoute prix_predit, rapport_modele et signale_modele."""
    resultat = df.copy()
    resultat["prix_predit"] = predictions_hors_echantillon(df, plis, graine).round(2)
    resultat["rapport_modele"] = resultat["ppv"] / resultat["prix_predit"]
    r = resultat["rapport_modele"]
    resultat["signale_modele"] = (r >= seuil) | (r <= 1 / seuil)
    return resultat


def fusionner(df: pd.DataFrame) -> pd.DataFrame:
    """Garde les medicaments signales par au moins une methode, « les deux » en tete,
    puis du plus grand ecart au plus petit (un prix 3 fois trop bas compte comme 3 fois trop haut)."""
    eq, mo = df["signale_equivalents"], df["signale_modele"]
    signales = df[eq | mo].copy()
    signales["methodes"] = np.select(
        [eq[signales.index] & mo[signales.index], eq[signales.index]],
        ["les deux", "equivalents"], default="modele",
    )
    ecart = np.fmax(np.abs(np.log(signales["rapport_modele"])),
                    np.abs(np.log(signales["rapport_equivalents"])))
    signales["_ordre"] = (signales["methodes"] != "les deux").astype(int)
    signales["_ecart"] = ecart
    signales = signales.sort_values(["_ordre", "_ecart"], ascending=[True, False])
    colonnes = [c for c in COLONNES_RAPPORT if c in signales.columns]
    return signales[colonnes].round({"rapport_modele": 2, "rapport_equivalents": 2})


def analyser(df: pd.DataFrame) -> pd.DataFrame:
    p = PARAMS["anomalies"]
    graine = PARAMS["preparation"]["graine"]
    complet = rapport_equivalents(df, p["min_equivalents"], p["seuil_equivalents"])
    complet = rapport_modele(complet, p["seuil_modele"], p["plis_cv"], graine)
    return fusionner(complet)


def jeu_fictif_avec_anomalie(n: int = 600) -> pd.DataFrame:
    """Jeu fictif ou le medicament code 100000 a un prix multiplie par 10 (verification T12)."""
    from src.fictif import generer

    df = generer(n=n, graine=PARAMS["preparation"]["graine"])
    df.loc[df["code"] == 100000, "ppv"] *= 10
    return df


def main(fictif: bool = False) -> pd.DataFrame:
    df = jeu_fictif_avec_anomalie() if fictif else pd.read_csv(
        RACINE / PARAMS["preparation"]["complet"], encoding="utf-8")
    rapport = analyser(df)
    sortie = RACINE / PARAMS["modeles"]["rapports"] / "prix_anormaux.csv"
    sortie.parent.mkdir(exist_ok=True)
    rapport.to_csv(sortie, index=False, encoding="utf-8")

    print(f"{len(df)} medicaments, {len(rapport)} signales -> {sortie}")
    print(rapport["methodes"].value_counts().to_string())
    print("\n5 premiers cas :")
    print(rapport.head(5)[["methodes", "nom", "ppv", "prix_predit", "rapport_modele",
                           "rapport_equivalents"]].to_string(index=False))
    return rapport


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("--fictif", action="store_true")
    main(fictif=a.parse_args().fictif)
