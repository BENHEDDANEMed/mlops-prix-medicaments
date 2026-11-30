"""Test de fumee : l'environnement du projet s'installe et s'importe."""
import importlib

import pytest

MODULES = ["pandas", "sklearn", "mlflow", "dvc", "flaml", "prefect", "shap", "fastapi"]


@pytest.mark.parametrize("nom", MODULES)
def test_module_importable(nom):
    assert importlib.import_module(nom) is not None