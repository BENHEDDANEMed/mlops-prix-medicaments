"""Outils communs du registre MLflow (T9) : regle de qualite et alias.

Alias utilises sur le modele enregistre « prix-medicaments » :
- @staging    : candidat choisi par evaluer.py, pas encore servi ;
- @production : modele servi par l'API (copie dans l'image Docker, T21) ;
- @precedente : ancienne production, gardee pour le retour arriere.
"""
from __future__ import annotations

import json

import mlflow
from mlflow import MlflowClient
from mlflow.exceptions import MlflowException

from src.commun import PARAMS, RACINE

NOM = PARAMS["mlflow"]["modele_enregistre"]


def client() -> MlflowClient:
    mlflow.set_tracking_uri(PARAMS["mlflow"]["tracking_uri"])
    return MlflowClient()


def chemin_metriques():
    return RACINE / PARAMS["modeles"]["rapports"] / "metrics.json"


def lire_metriques() -> dict:
    return json.loads(chemin_metriques().read_text(encoding="utf-8"))


def respecte_qualite(candidat: dict, reference: dict) -> tuple[bool, list[str]]:
    """Regle de qualite unique (EF-28) : R2 minimal (sur la metrique de params.yaml, r2_log par
    defaut) et meilleure MAE en DH que la reference.

    Renvoie (ok, raisons d'echec). Reutilisable par Prefect (T16) et la CI (T10).
    """
    q = PARAMS["qualite"]
    metrique = q.get("metrique", "r2")
    raisons = []
    if candidat[metrique] < q["r2_min"]:
        raisons.append(f"{metrique} {candidat[metrique]:.3f} < {q['r2_min']}")
    if q["battre_reference"] and candidat["mae"] >= reference["mae"]:
        raisons.append(f"MAE {candidat['mae']:.2f} >= reference {reference['mae']:.2f}")
    return not raisons, raisons


def version_alias(c: MlflowClient, alias: str) -> str | None:
    try:
        return str(c.get_model_version_by_alias(NOM, alias).version)
    except MlflowException:
        return None
