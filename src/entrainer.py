"""T7 : entraine la reference, la foret et le modele lisible, et trace tout dans MLflow.

Usage :
    python -m src.entrainer             # data/prepared/train.csv et test.csv (sortie de T4)
    python -m src.entrainer --fictif    # jeu fictif genere (avant l'arrivee des vraies donnees)
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

import joblib
import mlflow
import pandas as pd
from mlflow.models import infer_signature
from sklearn.model_selection import train_test_split

from src.commun import PARAMS, RACINE, calculer_metriques, separer_X_y
from src.modeles import construire_modeles


def empreinte(chemin: Path) -> str:
    """Version des donnees : md5 du fichier (le meme calcul que DVC)."""
    return hashlib.md5(chemin.read_bytes()).hexdigest() if chemin.exists() else "fictif"


def charger_donnees(fictif: bool) -> tuple[pd.DataFrame, pd.DataFrame, str]:
    if fictif:
        from src.fictif import generer

        df = generer(n=600, graine=PARAMS["graine"])
        train, test = train_test_split(df, test_size=PARAMS["donnees"]["test_size"],
                                       random_state=PARAMS["graine"])
        return train, test, "fictif-600"
    ch = PARAMS["chemins"]
    train_p, test_p = RACINE / ch["train"], RACINE / ch["test"]
    return pd.read_csv(train_p), pd.read_csv(test_p), empreinte(train_p)


def entrainer(fictif: bool = False) -> dict[str, dict]:
    train, test, version = charger_donnees(fictif)
    X_tr, y_tr = separer_X_y(train)
    X_te, y_te = separer_X_y(test)

    mlflow.set_tracking_uri(PARAMS["mlflow"]["tracking_uri"])
    mlflow.set_experiment(PARAMS["mlflow"]["experience"])
    dossier = RACINE / PARAMS["chemins"]["modeles"]
    dossier.mkdir(exist_ok=True)

    resultats = {}
    for nom, modele in construire_modeles().items():
        with mlflow.start_run(run_name=nom):
            modele.fit(X_tr, y_tr)
            pred = modele.predict(X_te)
            metriques = calculer_metriques(y_te, pred)

            mlflow.set_tags({"modele": nom, "version_donnees": version})
            mlflow.log_params({"modele": nom, "n_train": len(X_tr), "n_test": len(X_te),
                               "graine": PARAMS["graine"], **_params_modele(nom)})
            mlflow.log_metrics(metriques)
            # cloudpickle : la reference est une classe maison (skops la refuse par defaut)
            mlflow.sklearn.log_model(modele, name="modele",
                                     serialization_format="cloudpickle",
                                     signature=infer_signature(X_te, pred),
                                     input_example=X_te.head(3))
            joblib.dump(modele, dossier / f"{nom}.joblib")
        resultats[nom] = metriques
        print(f"{nom:10s} MAE={metriques['mae']:8.2f} DH  R2={metriques['r2']:.3f}  "
              f"MAPE={metriques['mape']:.1f} %")

    rapports = RACINE / PARAMS["chemins"]["rapports"]
    rapports.mkdir(exist_ok=True)
    (rapports / "entrainement.json").write_text(json.dumps(resultats, indent=2), encoding="utf-8")
    return resultats


def _params_modele(nom: str) -> dict:
    p = PARAMS["modeles"][nom]
    return {f"{nom}.{k}": str(v) for k, v in p.items()}


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("--fictif", action="store_true")
    entrainer(fictif=a.parse_args().fictif)
