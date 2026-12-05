"""Tests de T13 : explications SHAP en dirhams."""
import pandas as pd
import pytest

from src.commun import ENTREE_API, VARIABLES, separer_X_y
from src.expliquer import Explicateur
from src.fictif import generer
from src.modeles import construire_modeles


@pytest.fixture(scope="module")
def explicateur():
    X, y = separer_X_y(generer(n=300, graine=42))
    foret = construire_modeles()["foret"].fit(X, y)
    return Explicateur(foret, X.sample(20, random_state=42))


def test_prix_moyen_plus_contributions_egale_prix_estime(explicateur):
    """Verification du dossier (a l'arrondi pres : 7 contributions arrondies a 0,01 DH)."""
    e = explicateur.expliquer(ENTREE_API)
    total = e["prix_moyen_dh"] + sum(c["effet_dh"] for c in e["contributions"])
    assert total == pytest.approx(e["prix_estime_dh"], abs=0.05)


def test_une_contribution_par_variable_d_origine(explicateur):
    e = explicateur.expliquer(ENTREE_API)
    assert sorted(c["variable"] for c in e["contributions"]) == sorted(VARIABLES)


def test_somme_exacte_sans_arrondi(explicateur):
    x = pd.DataFrame([ENTREE_API])[VARIABLES]
    total = explicateur.prix_moyen_dh + explicateur.contributions(x).sum()
    assert total == pytest.approx(explicateur.modele.predict(x)[0], rel=1e-6)


def test_molecule_inconnue_et_valeurs_manquantes(explicateur):
    e = explicateur.expliquer({**ENTREE_API, "dci": "JAMAIS_VUE", "dosage_valeur": None})
    assert e["prix_estime_dh"] > 0
    assert len(e["contributions"]) == len(VARIABLES)


def test_statut_princeps_augmente_le_prix(explicateur):
    """Le jeu fictif rend les princeps 1,9 fois plus chers : la contribution doit etre positive."""
    e = explicateur.expliquer({**ENTREE_API, "statut": "P"})
    statut = next(c for c in e["contributions"] if c["variable"] == "statut")
    assert statut["effet_dh"] > 0
