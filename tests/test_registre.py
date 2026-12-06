"""Tests de T9 : regle de qualite, registre, promotion et retour arriere."""
import json

import pytest

from src.registre import respecte_qualite


def test_qualite_ok():
    ok, raisons = respecte_qualite({"r2": 0.9, "r2_log": 0.9, "mae": 10}, {"mae": 20})
    assert ok and raisons == []


def test_qualite_refuse_r2_trop_bas():
    ok, raisons = respecte_qualite({"r2": 0.9, "r2_log": 0.1, "mae": 10}, {"mae": 20})
    assert not ok and "r2_log" in raisons[0]


def test_qualite_jugee_sur_le_log_du_prix():
    """Cas des vraies donnees : la foret fait R2 0,47 en DH (ecrase par les medicaments tres
    chers) mais 0,73 sur le log, et une MAE plus faible que la reference : elle est promue."""
    ok, _ = respecte_qualite({"r2": 0.47, "r2_log": 0.73, "mae": 192}, {"mae": 220})
    assert ok


def test_qualite_refuse_si_pas_mieux_que_reference():
    ok, raisons = respecte_qualite({"r2": 0.9, "r2_log": 0.9, "mae": 25}, {"mae": 20})
    assert not ok and "reference" in raisons[0]


@pytest.fixture
def projet(tmp_path, monkeypatch):
    """Projet isole : MLflow et rapports dans un dossier temporaire."""
    import src.entrainer as e
    import src.registre as r

    for module in (e, r):
        monkeypatch.setattr(module, "RACINE", tmp_path)
    monkeypatch.setitem(e.PARAMS["mlflow"], "tracking_uri", f"sqlite:///{tmp_path / 'mlflow.db'}")
    return tmp_path


def test_cycle_complet_registre(projet):
    from src.entrainer import entrainer
    from src.evaluer import evaluer
    from src.promouvoir import promouvoir
    from src.registre import client, version_alias
    from src.retour_arriere import retour_arriere

    entrainer(fictif=True)
    r1 = evaluer()
    assert r1["meilleur"] != "reference"
    assert json.loads((projet / "reports" / "metrics.json").read_text())["version_registre"] == "1"
    assert promouvoir()
    c = client()
    assert version_alias(c, "production") == "1"

    # Nouvel entrainement -> version 2 promue, la 1 devient @precedente
    entrainer(fictif=True)
    evaluer()
    assert promouvoir()
    assert (version_alias(c, "production"), version_alias(c, "precedente")) == ("2", "1")

    # Retour arriere, puis annulation du retour arriere
    assert retour_arriere()
    assert (version_alias(c, "production"), version_alias(c, "precedente")) == ("1", "2")
    assert retour_arriere()
    assert version_alias(c, "production") == "2"


def test_promotion_refusee_sous_le_seuil(projet, monkeypatch):
    from src.entrainer import entrainer
    from src.evaluer import evaluer
    from src.promouvoir import promouvoir
    from src.registre import PARAMS, client, version_alias

    entrainer(fictif=True)
    evaluer()
    monkeypatch.setitem(PARAMS["qualite"], "r2_min", 0.999)
    assert not promouvoir()
    assert version_alias(client(), "production") is None


def test_evaluer_ignore_les_executions_sur_d_autres_donnees(projet, monkeypatch):
    """Bug trouve sur les vraies donnees : une ancienne execution FLAML du jeu fictif
    ne doit pas etre comparee (ni promue) avec des modeles entraines sur d'autres donnees."""
    import mlflow

    from src.entrainer import entrainer
    from src.evaluer import evaluer
    from src.registre import PARAMS

    mlflow.set_tracking_uri(PARAMS["mlflow"]["tracking_uri"])
    mlflow.set_experiment(PARAMS["mlflow"]["experience"])
    with mlflow.start_run(run_name="flaml-10s"):  # ancienne execution, autres donnees, MAE imbattable
        mlflow.set_tags({"modele": "flaml", "version_donnees": "autre"})
        mlflow.log_metrics({"mae": 0.01, "rmse": 0.01, "r2": 0.999, "mape": 0.01})
    entrainer(fictif=True)
    rapport = evaluer()
    assert "flaml-10s" not in rapport["modeles"]
    assert rapport["meilleur"] in {"foret", "lineaire"}
