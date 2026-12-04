"""Tests de l'inspection (T2) sur un petit tableau fictif."""
import json
from pathlib import Path

import pandas as pd
import pytest
import yaml

from src.inspecter import inspecter

COLONNES = yaml.safe_load(Path("params.yaml").read_text(encoding="utf-8"))["donnees"]["colonnes"]


@pytest.fixture
def brut():
    lignes = [
        # code, nom, dci, dosage, unite, forme, presentation, ppv, ph, br, statut, taux
        (1, "A", "PARACETAMOL", "500", "MG", "COMPRIME", "BOITE 16", 15.6, 10.4, 15.6, "P", "70%"),
        (2, "A", "PARACETAMOL", "500", "MG", "COMPRIME", "BOITE 16", 15.6, 10.4, 15.6, "P", "70%"),
        (3, "B", "CEFACLOR", "125/5", "MG/ML", "SIROP", "FLACON", 0.0, 0.0, 0.0, "G", "0%"),
        (4, "C", "EAU", None, None, "SOLUTION", "POCHE", 95.0, 0.0, 95.0, "G", "0%"),
    ]
    return pd.DataFrame(lignes, columns=list(COLONNES.values()))


def test_compte_les_problemes_du_fichier(brut):
    r = inspecter(brut, COLONNES)
    assert r["lignes"] == 4
    assert r["colonnes"]["DOSAGE1"]["manquantes"] == 1
    assert r["codes_en_double"] == 0
    assert r["doublons_hors_code"] == 1
    assert r["ppv_nuls"] == 1
    assert r["dosages_non_numeriques"] == 1
    assert r["statuts"] == {"P": 2, "G": 2}


def test_rapport_convertible_en_json(brut):
    json.dumps(inspecter(brut, COLONNES))


def test_colonne_absente_signalee(brut):
    with pytest.raises(ValueError, match="PPV"):
        inspecter(brut.drop(columns="PPV"), COLONNES)
