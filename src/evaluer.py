"""T9 (1/3) : compare les modeles entraines, ecrit reports/metrics.json,
enregistre le meilleur dans le registre MLflow et lui pose l'alias @staging.

Usage : python -m src.evaluer
"""
from __future__ import annotations

import json

import mlflow

from src.commun import PARAMS
from src.registre import NOM, chemin_metriques, client

METRIQUES = ["mae", "rmse", "r2", "mape", "r2_log"]


def derniers_runs() -> dict[str, dict]:
    """Derniere execution terminee de chaque modele (reference, foret, lineaire, flaml-XXs)."""
    client()
    runs = mlflow.search_runs(
        experiment_names=[PARAMS["mlflow"]["experience"]],
        filter_string="attributes.status = 'FINISHED'",
        order_by=["attributes.start_time DESC"],
    )
    if runs.empty:
        raise SystemExit("Aucune execution MLflow : lancer d'abord src.entrainer")
    # On ne compare que des modeles entraines sur les memes donnees que la derniere reference :
    # sinon une ancienne execution (jeu fictif, ancienne version des donnees) peut gagner.
    refs = runs[runs["tags.mlflow.runName"] == "reference"]
    if refs.empty:
        raise SystemExit("La reference naive manque : lancer src.entrainer")
    version = refs.iloc[0]["tags.version_donnees"]
    runs = runs[runs["tags.version_donnees"] == version]
    derniers = {}
    for _, r in runs.iterrows():
        nom = r["tags.mlflow.runName"]
        if nom not in derniers:
            derniers[nom] = {"run_id": r["run_id"],
                             "version_donnees": r.get("tags.version_donnees"),
                             **{m: float(r.get(f"metrics.{m}", float("nan"))) for m in METRIQUES}}
    return derniers


def evaluer() -> dict:
    runs = derniers_runs()
    candidats = {n: v for n, v in runs.items() if n != "reference"}
    meilleur = min(candidats, key=lambda n: candidats[n]["mae"])

    c = client()
    version = mlflow.register_model(f"runs:/{runs[meilleur]['run_id']}/modele", NOM)
    c.set_registered_model_alias(NOM, "staging", version.version)
    for cle in ("mae", "r2"):
        c.set_model_version_tag(NOM, version.version, cle, f"{runs[meilleur][cle]:.4f}")
    c.set_model_version_tag(NOM, version.version, "modele", meilleur)

    rapport = {"meilleur": meilleur, "version_registre": str(version.version),
               "reference": runs["reference"], "candidat": runs[meilleur], "modeles": runs}
    chemin = chemin_metriques()
    chemin.parent.mkdir(exist_ok=True)
    chemin.write_text(json.dumps(rapport, indent=2), encoding="utf-8")

    print(f"{'modele':12s} {'MAE':>8s} {'R2':>7s} {'R2 log':>7s} {'MAPE':>6s}")
    for n, v in sorted(runs.items(), key=lambda kv: kv[1]["mae"]):
        print(f"{n:12s} {v['mae']:8.2f} {v['r2']:7.3f} {v['r2_log']:7.3f} {v['mape']:5.1f}%")
    print(f"-> {meilleur} enregistre : {NOM} version {version.version} @staging")
    return rapport


if __name__ == "__main__":
    evaluer()
