"""Tests de T15 : la Model Card est attachee a la version @production."""
import pytest


@pytest.fixture
def projet(tmp_path, monkeypatch):
    """Projet isole : MLflow et rapports dans un dossier temporaire."""
    import src.entrainer as e
    import src.publier_card as p
    import src.registre as r

    for module in (e, r, p):
        monkeypatch.setattr(module, "RACINE", tmp_path)
    monkeypatch.setitem(e.PARAMS["mlflow"], "tracking_uri", f"sqlite:///{tmp_path / 'mlflow.db'}")
    return tmp_path


def test_sans_production_rien_n_est_publie(projet):
    from src.publier_card import publier

    (projet / "MODEL_CARD.md").write_text("# Carte", encoding="utf-8")
    assert publier() is None


def test_carte_visible_avec_production(projet):
    from src.entrainer import entrainer
    from src.evaluer import evaluer
    from src.promouvoir import promouvoir
    from src.publier_card import publier
    from src.registre import NOM, client

    entrainer(fictif=True)
    evaluer()
    assert promouvoir()
    (projet / "MODEL_CARD.md").write_text("# Model Card - prix-medicaments", encoding="utf-8")

    assert publier() == "1"
    c = client()
    v = c.get_model_version_by_alias(NOM, "production")
    assert v.description.startswith("# Model Card")
    assert len(v.tags["model_card"]) == 12 and v.tags["commit"]
    assert "MODEL_CARD.md" in [a.path for a in c.list_artifacts(v.run_id)]
