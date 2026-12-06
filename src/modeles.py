"""Les trois modeles de T7 : reference naive, foret aleatoire, modele lisible."""
from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, RegressorMixin
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import Ridge

from src.commun import PARAMS, construire_pipeline


class ReferenceMediane(BaseEstimator, RegressorMixin):
    """EF-10 : prix = mediane du PPV des medicaments de meme molecule et meme forme.
    Groupe jamais vu -> mediane de la molecule seule -> mediane globale."""

    def __init__(self, groupes=("dci", "forme")):
        self.groupes = groupes

    def fit(self, X: pd.DataFrame, y):
        df = X.copy()
        df["_y"] = np.asarray(y, dtype=float)
        g = list(self.groupes)
        self.table_ = df.groupby(g)["_y"].median().to_dict()
        self.table_dci_ = df.groupby(g[0])["_y"].median().to_dict()
        self.mediane_globale_ = float(df["_y"].median())
        return self

    def predict(self, X: pd.DataFrame):
        g = list(self.groupes)
        out = []
        for _, ligne in X[g].iterrows():
            cle = tuple(ligne) if len(g) > 1 else ligne.iloc[0]
            if cle in self.table_:
                out.append(self.table_[cle])
            else:
                out.append(self.table_dci_.get(ligne.iloc[0], self.mediane_globale_))
        return np.asarray(out, dtype=float)


def construire_modeles(graine: int | None = None) -> dict:
    """Renvoie les trois modeles, reglages lus dans params.yaml."""
    graine = PARAMS["preparation"]["graine"] if graine is None else graine
    p = PARAMS["modeles"]
    foret = {k: v for k, v in p["foret"].items() if k != "encodage"}
    return {
        "reference": ReferenceMediane(groupes=tuple(p["reference"]["groupes"])),
        "foret": construire_pipeline(RandomForestRegressor(**foret, random_state=graine, n_jobs=-1),
                                     encodage=p["foret"].get("encodage", "onehot")),
        "lineaire": construire_pipeline(Ridge(**p["lineaire"])),
    }
