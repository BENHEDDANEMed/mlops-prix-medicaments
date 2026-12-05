"""Tests de T8 (FLAML). Budgets tres courts pour que la CI reste rapide."""
import json

import pandas as pd

from src.commun import ENTREE_API, VARIABLES, construire_pipeline, separer_X_y
from src.entrainer_automl import RegresseurFLAML
from src.fictif import generer


def test_flaml_dans_le_pipeline_predit_en_dirhams():
    X, y = separer_X_y(generer(n=200, graine=42))
    modele = construire_pipeline(RegresseurFLAML(budget=2)).fit(X, y)
    prix = modele.predict(pd.DataFrame([ENTREE_API])[VARIABLES])[0]
    assert 1 < prix < 1000
    assert modele.regressor_.named_steps["modele"].meilleur_estimateur_


def test_etude_budget_bout_en_bout(tmp_path, monkeypatch):
    import src.entrainer as e
    import src.entrainer_automl as a

    for module in (e, a):
        monkeypatch.setattr(module, "RACINE", tmp_path)
    monkeypatch.setitem(a.PARAMS["mlflow"], "tracking_uri", f"sqlite:///{tmp_path / 'mlflow.db'}")

    res = a.etudier_budgets([1, 2], fictif=True)
    assert [r["budget_s"] for r in res] == [1, 2]
    rapport = json.loads((tmp_path / "reports" / "budget_flaml.json").read_text(encoding="utf-8"))
    assert {"budget_s", "meilleur", "mae", "r2"} <= set(rapport[0])
    assert (tmp_path / "reports" / "budget_flaml.png").exists()
