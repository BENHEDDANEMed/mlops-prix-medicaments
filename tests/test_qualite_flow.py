"""Tests de T16 : workflow Prefect de reentrainement (la porte qualite T10 est testee
dans tests/test_verifier_qualite.py)."""
import pytest

BON = {"meilleur": "foret", "reference": {"mae": 220.0},
       "candidat": {"mae": 192.0, "r2": 0.47, "r2_log": 0.73, "mape": 52.0}}
MAUVAIS = {"meilleur": "foret", "reference": {"mae": 220.0},
           "candidat": {"mae": 250.0, "r2": 0.1, "r2_log": 0.3, "mape": 80.0}}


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
