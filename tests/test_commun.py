"""Tests du contrat commun (T3)."""
from pathlib import Path

import numpy as np
import pandas as pd
import pytest
from sklearn.linear_model import Ridge

from src.commun import (
    COLONNES_PREPAREES,
    ENTREE_API,
    INTERDITES,
    VARIABLES,
    calculer_metriques,
    construire_pipeline,
    separer_X_y,
    verifier_pas_de_fuite,
)

FICTIF = Path(__file__).parent / "donnees" / "fictif.csv"


@pytest.fixture
def fictif():
    return pd.read_csv(FICTIF)


def test_fictif_respecte_le_contrat(fictif):
    assert list(fictif.columns) == COLONNES_PREPAREES
    assert len(fictif) == 50
    assert (fictif["ppv"] > 0).all()
    assert not set(INTERDITES) & set(fictif.columns)


def test_metriques_cas_parfait():
    y = [10.0, 20.0, 40.0]
    m = calculer_metriques(y, y)
    assert m == {"mae": 0.0, "rmse": 0.0, "r2": 1.0, "mape": 0.0, "r2_log": 1.0}


def test_metriques_cas_connu():
    m = calculer_metriques([10.0, 20.0], [12.0, 18.0])
    assert m["mae"] == pytest.approx(2.0)
    assert m["mape"] == pytest.approx(15.0)


def test_aucune_variable_interdite_dans_X(fictif):
    X, _ = separer_X_y(fictif)
    assert not set(INTERDITES) & set(X.columns)
    assert list(X.columns) == VARIABLES


def test_fuite_detectee():
    with pytest.raises(ValueError, match="Fuite"):
        verifier_pas_de_fuite(pd.DataFrame({"dci": ["A"], "prix_hopital": [1.0]}))


def test_valeurs_manquantes_acceptees(fictif):
    """Le referentiel a des dosages, unites et statuts manquants (reports/inspection.json)."""
    X, y = separer_X_y(fictif)
    modele = construire_pipeline(Ridge()).fit(X, y)
    trous = pd.DataFrame([{**ENTREE_API, "dosage_valeur": None, "dosage_unite": None,
                           "statut": None, "nb_unites": None}])[VARIABLES]
    assert modele.predict(trous)[0] > 0


def test_molecule_inconnue_acceptee(fictif):
    X, y = separer_X_y(fictif)
    modele = construire_pipeline(Ridge()).fit(X, y)
    inconnu = pd.DataFrame([{**ENTREE_API, "dci": "MOLECULE_JAMAIS_VUE", "forme": "PATCH"}])
    prix = modele.predict(inconnu[VARIABLES])
    assert np.isfinite(prix).all() and prix[0] > 0


def test_prediction_en_dirhams(fictif):
    """La cible est apprise en log mais la prediction revient en DH (ordre de grandeur reel)."""
    X, y = separer_X_y(fictif)
    pred = construire_pipeline(Ridge(alpha=1.0)).fit(X, y).predict(X)
    assert 0.2 < np.median(pred) / np.median(y) < 5
