"""T8 : AutoML FLAML compare a la foret, et effet du budget de temps.

Pour chaque budget (params.yaml, automl.budgets) : FLAML cherche le meilleur modele
(LightGBM, XGBoost, forets...) pendant ce temps, on l'evalue sur le test et on trace
l'execution dans MLflow. Resultat : reports/budget_flaml.json et sa courbe.

Usage :
    python -m src.entrainer_automl                 # vraies donnees, budgets 10, 30, 60, 120 s
    python -m src.entrainer_automl --fictif        # jeu fictif
    python -m src.entrainer_automl --budgets 10    # un seul budget court (CI, demo)
"""
from __future__ import annotations

import argparse
import json
import time

import joblib
from sklearn.base import BaseEstimator, RegressorMixin

from src.commun import (
    PARAMS,
    RACINE,
    calculer_metriques,
    construire_pipeline,
    separer_X_y,
)


class RegresseurFLAML(BaseEstimator, RegressorMixin):
    """FLAML emballe comme un modele scikit-learn.

    Il se place dans le meme pipeline que la foret (pretraitement + cible en log),
    donc la comparaison est equitable et l'API le charge de la meme facon.
    """

    def __init__(self, budget: int = 30, metrique: str = "mae", graine: int = 42):
        self.budget = budget
        self.metrique = metrique
        self.graine = graine

    def fit(self, X, y):
        from flaml import (
            AutoML,  # imports paresseux : l'API charge ce modele sans mlflow
        )

        self.automl_ = AutoML()
        self.automl_.fit(
            X_train=X, y_train=y, task="regression",
            time_budget=self.budget, metric=self.metrique, seed=self.graine,
            verbose=0,
            mlflow_logging=False,  # sinon FLAML cree ses propres executions MLflow (cf. dossier T8)
        )
        self.meilleur_estimateur_ = self.automl_.best_estimator
        return self

    def predict(self, X):
        return self.automl_.predict(X)


def etudier_budgets(budgets: list[int], fictif: bool = False) -> list[dict]:
    import mlflow
    from mlflow.models import infer_signature

    from src.entrainer import charger_donnees

    train, test, version = charger_donnees(fictif)
    X_tr, y_tr = separer_X_y(train)
    X_te, y_te = separer_X_y(test)
    graine = PARAMS["preparation"]["graine"]
    metrique = PARAMS["automl"]["metrique"]

    mlflow.set_tracking_uri(PARAMS["mlflow"]["tracking_uri"])
    mlflow.set_experiment(PARAMS["mlflow"]["experience"])
    dossier = RACINE / PARAMS["modeles"]["dossier"]
    dossier.mkdir(exist_ok=True)

    resultats = []
    for budget in budgets:
        modele = construire_pipeline(RegresseurFLAML(budget, metrique, graine))
        with mlflow.start_run(run_name=f"flaml-{budget}s"):
            debut = time.perf_counter()
            modele.fit(X_tr, y_tr)
            duree = time.perf_counter() - debut
            pred = modele.predict(X_te)
            metriques = calculer_metriques(y_te, pred)
            choix = modele.regressor_.named_steps["modele"].meilleur_estimateur_

            mlflow.set_tags({"modele": "flaml", "version_donnees": version})
            mlflow.log_params({"modele": "flaml", "flaml.budget_s": budget,
                               "flaml.metrique": metrique, "flaml.meilleur": choix,
                               "n_train": len(X_tr), "graine": graine})
            mlflow.log_metrics({**metriques, "duree_s": duree})
            mlflow.sklearn.log_model(modele, name="modele", serialization_format="cloudpickle",
                                     signature=infer_signature(X_te, pred),
                                     input_example=X_te.head(3))
            joblib.dump(modele, dossier / f"flaml_{budget}s.joblib")

        resultats.append({"budget_s": budget, "meilleur": choix, "duree_s": round(duree, 1),
                          **metriques})
        print(f"budget {budget:4d} s -> {choix:10s} MAE={metriques['mae']:8.2f} DH  "
              f"R2={metriques['r2']:.3f}")

    rapports = RACINE / PARAMS["modeles"]["rapports"]
    rapports.mkdir(exist_ok=True)
    (rapports / "budget_flaml.json").write_text(json.dumps(resultats, indent=2), encoding="utf-8")
    tracer_courbe(resultats, rapports / "budget_flaml.png")
    return resultats


def tracer_courbe(resultats: list[dict], chemin) -> None:
    """Courbe MAE en fonction du budget, avec la foret de T7 en pointille si disponible."""
    import matplotlib.pyplot as plt

    budgets = [r["budget_s"] for r in resultats]
    fig, ax = plt.subplots(figsize=(6, 4))
    ax.plot(budgets, [r["mae"] for r in resultats], marker="o", label="FLAML")
    for r in resultats:
        ax.annotate(r["meilleur"], (r["budget_s"], r["mae"]), textcoords="offset points",
                    xytext=(0, 8), ha="center", fontsize=8)
    t7 = RACINE / PARAMS["modeles"]["rapports"] / "entrainement.json"
    if t7.exists():
        foret = json.loads(t7.read_text(encoding="utf-8")).get("foret")
        if foret:
            ax.axhline(foret["mae"], linestyle="--", color="gray", label="Foret (T7)")
    ax.set_xlabel("Budget de temps FLAML (s)")
    ax.set_ylabel("MAE sur le test (DH)")
    ax.set_title("Effet du budget de temps sur FLAML")
    ax.legend()
    fig.tight_layout()
    fig.savefig(chemin, dpi=120)
    plt.close(fig)


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("--fictif", action="store_true")
    a.add_argument("--budgets", type=int, nargs="+", default=PARAMS["automl"]["budgets"])
    args = a.parse_args()
    etudier_budgets(args.budgets, fictif=args.fictif)
