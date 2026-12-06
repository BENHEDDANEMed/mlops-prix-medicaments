"""Contrat commun du projet (T3).

Ce module fixe ce que tout le monde utilise :
- les colonnes des donnees preparees ;
- le pretraitement des variables d'entree ;
- le calcul des metriques (format de reports/metrics.json) ;
- le format des routes de l'API (/predict et /explain).

Zineb produit des CSV au format COLONNES_PREPAREES, Yassir entraine dessus,
Mohamed construit l'API sur les schemas ENTREE_API / SORTIE_PREDICT / SORTIE_EXPLAIN.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd
import yaml
from sklearn.compose import ColumnTransformer, TransformedTargetRegressor
from sklearn.impute import SimpleImputer
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import FunctionTransformer, OneHotEncoder, TargetEncoder

RACINE = Path(__file__).resolve().parents[1]


# --------------------------------------------------------------------------- params
def charger_params(chemin: str | Path | None = None) -> dict:
    """Lit params.yaml (seule source des reglages)."""
    chemin = Path(chemin) if chemin else RACINE / "params.yaml"
    with open(chemin, encoding="utf-8") as f:
        return yaml.safe_load(f)


PARAMS = charger_params()
CIBLE: str = PARAMS["variables"]["cible"]
CATEGORIELLES: list[str] = PARAMS["variables"]["categorielles"]
NUMERIQUES: list[str] = PARAMS["variables"]["numeriques"]
INTERDITES: list[str] = PARAMS["variables"]["interdites"]
VARIABLES: list[str] = CATEGORIELLES + NUMERIQUES

# Colonnes de data/prepared/*.csv produites par src/preparer.py (T4), dans cet ordre.
# Les prix interdits en sont deja retires par Zineb ; verifier_pas_de_fuite reste un garde-fou.
COLONNES_PREPAREES: list[str] = [
    "code", "nom", "dci", "dosage_valeur", "dosage_unite", "forme", "presentation",
    "ppv", "statut", "taux_remboursement", "dosage", "nb_unites",
]


# --------------------------------------------------------------------------- donnees
def separer_X_y(df: pd.DataFrame) -> tuple[pd.DataFrame, pd.Series]:
    """Renvoie les variables autorisees et la cible. Les colonnes interdites sont ecartees."""
    verifier_colonnes(df)
    X = df[VARIABLES].copy()
    X[NUMERIQUES] = X[NUMERIQUES].astype(float)
    verifier_pas_de_fuite(X)
    return X, df[CIBLE].astype(float)


def verifier_colonnes(df: pd.DataFrame) -> None:
    manquantes = [c for c in [*VARIABLES, CIBLE] if c not in df.columns]
    if manquantes:
        raise ValueError(f"Colonnes manquantes dans les donnees preparees : {manquantes}")


def verifier_pas_de_fuite(X: pd.DataFrame) -> None:
    """EF-09 : le prix hopital et la base de remboursement ne doivent jamais entrer dans le modele."""
    fuite = [c for c in X.columns if c in INTERDITES or c == CIBLE]
    if fuite:
        raise ValueError(f"Fuite de donnees : {fuite} ne doivent pas etre des variables d'entree")


# --------------------------------------------------------------------------- pretraitement
def en_texte(X):
    """Categorielles en texte, valeur manquante -> INCONNU (accepte None, NaN et pd.NA)."""
    X = pd.DataFrame(X).astype(object)
    return X.where(X.notna(), "INCONNU").astype(str)


def construire_preprocesseur(encodage: str = "onehot") -> ColumnTransformer:
    """Categorielles -> one-hot (lisible : une colonne par molecule) ou encodage par la cible
    (« cible » : chaque molecule remplacee par son log-prix moyen, calcule en validation croisee
    pour eviter la fuite ; bien meilleur pour les arbres avec ~1000 molecules).
    Molecule inconnue : vecteur nul (one-hot) ou moyenne generale (cible), jamais d'erreur.
    Numeriques -> mediane si manquant, puis log1p (dosage et nb d'unites sont tres asymetriques)."""
    encodeur = (TargetEncoder(random_state=PARAMS["preparation"]["graine"]) if encodage == "cible"
                else OneHotEncoder(handle_unknown="ignore", sparse_output=False))
    categ = Pipeline([
        ("texte", FunctionTransformer(en_texte, feature_names_out="one-to-one")),
        ("encodage", encodeur),
    ])
    num = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("log", FunctionTransformer(np.log1p, feature_names_out="one-to-one")),
    ])
    return ColumnTransformer(
        [("cat", categ, CATEGORIELLES), ("num", num, NUMERIQUES)],
        verbose_feature_names_out=False,
    )


def cible_en_log(regresseur) -> TransformedTargetRegressor:
    """EF-08 : le modele apprend log(PPV) mais predit directement en dirhams."""
    return TransformedTargetRegressor(regressor=regresseur, func=np.log, inverse_func=np.exp)


def construire_pipeline(regresseur, encodage: str = "onehot") -> TransformedTargetRegressor:
    """Pipeline complet : pretraitement + modele, cible en log."""
    return cible_en_log(Pipeline([("pre", construire_preprocesseur(encodage)), ("modele", regresseur)]))


# --------------------------------------------------------------------------- metriques
def calculer_metriques(y_vrai, y_pred) -> dict[str, float]:
    """Format unique des metriques (EF-14), en dirhams."""
    y_vrai = np.asarray(y_vrai, dtype=float)
    y_pred = np.asarray(y_pred, dtype=float)
    return {
        "mae": float(mean_absolute_error(y_vrai, y_pred)),
        "rmse": float(np.sqrt(mean_squared_error(y_vrai, y_pred))),
        "r2": float(r2_score(y_vrai, y_pred)),
        "mape": float(np.mean(np.abs((y_vrai - y_pred) / y_vrai)) * 100),
        # R2 sur le log du prix : chaque medicament pese pareil. Le R2 en DH est domine par
        # quelques medicaments tres chers (jusqu'a 38 480 DH) et sous-estime la qualite reelle.
        "r2_log": float(r2_score(np.log(y_vrai), np.log(np.clip(y_pred, 1e-6, None)))),
    }


# --------------------------------------------------------------------------- contrat API
# Memes formats que service/main.py (T17, Mohamed).
# Corps JSON attendu par POST /predict et POST /explain.
ENTREE_API = dict(PARAMS["fil_rouge"])  # medicament fil rouge (params.yaml)
# Reponse de POST /predict.
SORTIE_PREDICT = {"prix_estime_dh": 15.6, "version": "3"}
# Reponse de POST /explain : prix_moyen_dh + somme des effet_dh = prix_estime_dh.
SORTIE_EXPLAIN = {
    "prix_estime_dh": 15.6,
    "prix_moyen_dh": 48.2,
    "contributions": [{"variable": v, "valeur": ENTREE_API[v], "effet_dh": 0.0} for v in VARIABLES],
    "version": "3",
}
