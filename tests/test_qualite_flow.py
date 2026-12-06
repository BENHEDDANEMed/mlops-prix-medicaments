"""Tests de T10 (verifier_qualite) et T16 (workflow Prefect)."""
import json

import pytest

BON = {"meilleur": "foret", "reference": {"mae": 220.0},
       "candidat": {"mae": 192.0, "r2": 0.47, "r2_log": 0.73, "mape": 52.0}}
MAUVAIS = {"meilleur": "foret", "reference": {"mae": 220.0},
           "candidat": {"mae": 250.0, "r2": 0.1, "r2_log": 0.3, "mape": 80.0}}


@pytest.fixture
def rapports(tmp_path, monkeypatch):
    import src.registre as r

    monkeypatch.setattr(r, "RACINE", tmp_path)
    (tmp_path / "reports").mkdir()

    def ecrire(m):
        (tmp_path / "reports" / "metrics.json").write_text(json.dumps(m), encoding="utf-8")
    return ecrire


def test_verifier_qualite_accepte(rapports, capsys):
    from src.verifier_qualite import verifier

    rapports(BON)
    assert verifier()
    assert "OK : modele accepte" in capsys.readouterr().out


def test_verifier_qualite_refuse_sous_le_seuil(rapports, capsys):
    from src.verifier_qualite import verifier

    rapports(MAUVAIS)
    assert not verifier()
    assert "ECHEC" in capsys.readouterr().out


def test_seuil_trop_strict_refuse_meme_un_bon_modele(rapports, monkeypatch):
    """Demonstration EF-31 : avec un seuil trop strict, la CI devient rouge."""
    from src.registre import PARAMS
    from src.verifier_qualite import verifier

    rapports(BON)
    monkeypatch.setitem(PARAMS["qualite"], "r2_min", 0.99)
    assert not verifier()


def test_flow_valider_arrete_le_workflow():
    pytest.importorskip("prefect")
    from prefect.logging import disable_run_logger

    from flows.flow_reentrainement import valider

    with disable_run_logger():
        valider.fn(BON)  # accepte : pas d'erreur
        with pytest.raises(ValueError, match="refuse"):
            valider.fn(MAUVAIS)


def test_flow_s_arrete_avant_la_promotion(monkeypatch):
    """Verification T16 : sous le seuil, le flow echoue a « valider » et ne promeut rien."""
    pytest.importorskip("prefect")
    import flows.flow_reentrainement as f

    appels = []
    monkeypatch.setattr(f, "rejouer", lambda budget: appels.append("rejouer"))
    monkeypatch.setattr(f, "lire_metriques", lambda: MAUVAIS)
    monkeypatch.setattr(f, "promouvoir", lambda: appels.append("promouvoir"))
    # La vraie fonction de « valider », sans le moteur Prefect : le test ne depend
    # d'aucun serveur Prefect (un PREFECT_API_URL reste du TP6 le ferait echouer).
    monkeypatch.setattr(f, "valider", f.valider.fn)
    from prefect.logging import disable_run_logger

    with disable_run_logger(), pytest.raises(ValueError, match="refuse"):
        f.reentrainement.fn(budget_flaml=10)
    assert appels == ["rejouer"]
