"""Tests des modeles (T7)."""
import pandas as pd
import pytest
from sklearn.model_selection import train_test_split

from src.commun import (
    ENTREE_API,
    INTERDITES,
    VARIABLES,
    calculer_metriques,
    separer_X_y,
)
from src.fictif import generer
from src.modeles import ReferenceMediane, construire_modeles


@pytest.fixture(scope="module")
def decoupage():
    df = generer(n=400, graine=42)
    tr, te = train_test_split(df, test_size=0.2, random_state=42)
    return separer_X_y(tr), separer_X_y(te)


def test_aucune_variable_interdite_vue_par_les_modeles(decoupage):
    (X, y), _ = decoupage
    foret = construire_modeles()["foret"].fit(X, y)
    vues = list(foret.regressor_.named_steps["pre"].feature_names_in_)
    assert vues == VARIABLES
    assert not set(INTERDITES) & set(vues)


def test_la_foret_bat_la_reference(decoupage):
    (X, y), (Xt, yt) = decoupage
    m = construire_modeles()
    mae_ref = calculer_metriques(yt, m["reference"].fit(X, y).predict(Xt))["mae"]
    mae_foret = calculer_metriques(yt, m["foret"].fit(X, y).predict(Xt))["mae"]
    assert mae_foret < mae_ref


def test_reference_molecule_inconnue_donne_mediane_globale():
    X = pd.DataFrame({"dci": ["A", "A", "B"], "forme": ["C", "C", "C"]})
    ref = ReferenceMediane().fit(X, [10.0, 20.0, 100.0])
    inconnu = pd.DataFrame({"dci": ["Z"], "forme": ["C"]})
    assert ref.predict(inconnu)[0] == 20.0          # mediane de 10, 20, 100
    assert ref.predict(X.head(1))[0] == 15.0        # mediane du groupe (A, C)


def test_reference_forme_inconnue_retombe_sur_la_molecule():
    X = pd.DataFrame({"dci": ["A", "A"], "forme": ["C", "G"]})
    ref = ReferenceMediane().fit(X, [10.0, 30.0])
    assert ref.predict(pd.DataFrame({"dci": ["A"], "forme": ["SIROP"]}))[0] == 20.0


def test_modeles_reproductibles(decoupage):
    """ENF-01 : meme graine -> memes predictions."""
    (X, y), (Xt, _) = decoupage
    p1 = construire_modeles()["foret"].fit(X, y).predict(Xt)
    p2 = construire_modeles()["foret"].fit(X, y).predict(Xt)
    assert abs(p1 - p2).max() < 1e-3   # tolerance ENF-01 (sommes paralleles)


def test_fil_rouge_predit(decoupage):
    (X, y), _ = decoupage
    m = construire_modeles()["lineaire"].fit(X, y)
    assert m.predict(pd.DataFrame([ENTREE_API])[VARIABLES])[0] > 0


def test_entrainer_bout_en_bout(tmp_path, monkeypatch):
    """Lance T7 sur le jeu fictif dans un dossier temporaire (MLflow local)."""
    import src.entrainer as e
    monkeypatch.setattr(e, "RACINE", tmp_path)
    monkeypatch.setitem(e.PARAMS["mlflow"], "tracking_uri", f"sqlite:///{tmp_path / 'mlflow.db'}")
    res = e.entrainer(fictif=True)
    assert set(res) == {"reference", "foret", "lineaire"}
    assert res["foret"]["mae"] < res["reference"]["mae"]
    assert (tmp_path / "models" / "foret.joblib").exists()
    assert (tmp_path / "reports" / "entrainement.json").exists()


def test_foret_encodage_cible_accepte_une_molecule_inconnue(decoupage):
    (X, y), _ = decoupage
    foret = construire_modeles()["foret"].fit(X, y)
    inconnu = pd.DataFrame([{**ENTREE_API, "dci": "MOLECULE_JAMAIS_VUE"}])[VARIABLES]
    assert foret.predict(inconnu)[0] > 0
