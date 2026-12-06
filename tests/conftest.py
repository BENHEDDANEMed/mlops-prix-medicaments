"""Reglages communs des tests.

Les tests verifient la LOGIQUE de la regle de qualite, pas la valeur choisie dans params.yaml.
On fixe donc le seuil a 0,6 pour tous les tests : changer qualite.r2_min dans params.yaml
(par exemple 0.99 pour la demo du T10) fait echouer la porte qualite du pipeline,
pas les tests unitaires. Un test peut toujours le changer avec monkeypatch.
"""
import pytest

from src.commun import PARAMS


@pytest.fixture(autouse=True)
def seuil_de_reference(monkeypatch):
    monkeypatch.setitem(PARAMS["qualite"], "r2_min", 0.6)
    monkeypatch.setitem(PARAMS["qualite"], "metrique", "r2_log")
