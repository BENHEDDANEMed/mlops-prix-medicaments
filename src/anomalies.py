"""Prix anormaux par comparaison aux equivalents (T11) : python -m src.anomalies

Equivalents : meme molecule, meme dosage (texte complet, unite comprise), meme forme
et meme contenu de boite (nb_unites). Comparer par unite donnait de faux ecarts :
« 1 FLACON » compte 1 unite, « FLACON 100 ML » en compte 100.
"""
from pathlib import Path

import pandas as pd

from src.commun import PARAMS

CLE_EQUIVALENTS = ["dci", "dosage", "dosage_unite", "forme", "nb_unites"]


def _mediane_des_autres(prix: pd.Series) -> pd.Series:
    """Pour chaque medicament, mediane du prix des autres medicaments du groupe."""
    valeurs = prix.to_numpy()
    return pd.Series(
        [pd.Series(valeurs[[j for j in range(len(valeurs)) if j != i]]).median()
         for i in range(len(valeurs))],
        index=prix.index,
        dtype="float64",
    )


def rapport_equivalents(df: pd.DataFrame, min_equivalents: int, seuil: float) -> pd.DataFrame:
    """Ajoute nb_equivalents, rapport_equivalents et signale_equivalents.

    rapport_equivalents = PPV / mediane du PPV des equivalents.
    Signale si au moins min_equivalents equivalents et rapport >= seuil ou <= 1 / seuil.
    """
    resultat = df.copy()
    groupes = resultat["ppv"].groupby([resultat[c] for c in CLE_EQUIVALENTS], dropna=True)

    resultat["nb_equivalents"] = (groupes.transform("size") - 1).reindex(resultat.index).fillna(0).astype(int)
    mediane = groupes.transform(_mediane_des_autres).reindex(resultat.index)
    resultat["rapport_equivalents"] = (resultat["ppv"] / mediane).where(resultat["nb_equivalents"] >= 1)

    assez = resultat["nb_equivalents"] >= min_equivalents
    ecart = (resultat["rapport_equivalents"] >= seuil) | (resultat["rapport_equivalents"] <= 1 / seuil)
    resultat["signale_equivalents"] = assez & ecart
    return resultat


def main() -> None:
    p = PARAMS["anomalies"]
    complet = pd.read_csv(PARAMS["preparation"]["complet"], encoding="utf-8")
    rapport = rapport_equivalents(complet, p["min_equivalents"], p["seuil_equivalents"])
    sortie = Path(PARAMS["modeles"]["rapports"]) / "anomalies_equivalents.csv"
    signales = rapport[rapport["signale_equivalents"]].sort_values("rapport_equivalents", ascending=False)
    signales.to_csv(sortie, index=False, encoding="utf-8")
    avec = int((rapport["nb_equivalents"] >= p["min_equivalents"]).sum())
    print(f"{len(rapport)} medicaments, {avec} avec au moins {p['min_equivalents']} equivalents, "
          f"{len(signales)} signales -> {sortie}")


if __name__ == "__main__":
    main()
