"""Tests de la preparation des donnees (T4)."""
from pathlib import Path

import pandas as pd
import pytest
import yaml

from src.preparer import (
    convertir_nombre,
    decouper,
    extraire_nb_unites,
    normaliser_statut,
    premier_dosage,
    preparer,
)

COLONNES = yaml.safe_load(Path("params.yaml").read_text(encoding="utf-8"))["donnees"]["colonnes"]


@pytest.mark.parametrize("texte, attendu", [
    ("12,50 DH", 12.5),
    ("12.50", 12.5),
    ("1 234,50 DH", 1234.5),
    ("1.234,50", 1234.5),
    (" 95 dhs ", 95),
    (15.6, 15.6),
    ("70%", 70),
])
def test_convertir_nombre(texte, attendu):
    assert convertir_nombre(pd.Series([texte]))[0] == attendu


def test_convertir_nombre_illisible():
    assert convertir_nombre(pd.Series(["inconnu", None])).isna().all()


@pytest.mark.parametrize("texte, attendu", [
    ("500", 500), ("0,25", 0.25), ("500 / 125", 500), ("500/62.5", 500),
])
def test_premier_dosage(texte, attendu):
    assert premier_dosage(pd.Series([texte]))[0] == attendu


def test_dosage_inconnu_ou_nul_reste_vide():
    assert premier_dosage(pd.Series(["NA / 5", "0", None])).isna().all()


@pytest.mark.parametrize("texte, attendu", [
    ("1 BOITE 16 COMPRIME", 16),
    ("1 FLACON 60 ML", 60),
    ("1 SERINGUE .5 ML", 0.5),
    ("1 BIDON 10 L", 10000),
    ("1 BOITE 10 FLACON 5 ML", 50),
    ("1 BOITE 5 FLACON DE POUDRE +5 CARTOUCHE DE SOLVANT", 5),
])
def test_extraire_nb_unites(texte, attendu):
    assert extraire_nb_unites(texte) == pytest.approx(attendu)


def test_presentation_sans_nombre():
    assert extraire_nb_unites("FLACON") is None


def test_normaliser_statut():
    statuts = normaliser_statut(pd.Series(["P", " g ", "Princeps", "Générique", "?"]))
    assert statuts[:4].tolist() == ["P", "G", "P", "G"]
    assert pd.isna(statuts[4])


@pytest.fixture
def brut():
    boite = "1 BOITE 16 COMPRIME"
    lignes = [
        (1, "Daily Gé", "paracetamol", "500", "mg", "COMPRIME", boite, "15,60 DH", 10, 15, "P", "70%"),
        (2, "Daily Gé", "PARACETAMOL", "500", "MG", "COMPRIME", boite, "15.60", 10, 15, "P", "70%"),
        (3, "B", "AMOXICILLINE / ACIDE CLAVULANIQUE", "500/125", "MG / MG", "DISPOSITIF INTRA-UTÉRIN",
         boite, 80, 50, 80, "G", "70%"),
        (4, "C", "EAU", None, None, "SOLUTION", "1 POCHE 3 L", 0, 33, 33, "G", "0%"),
    ]
    return pd.DataFrame(lignes, columns=list(COLONNES.values()))


def test_preparer_supprime_doublons_et_prix_nuls(brut):
    assert preparer(brut, COLONNES)["code"].tolist() == [1, 3]


def test_preparer_garde_les_associations(brut):
    ligne = preparer(brut, COLONNES).iloc[1]
    assert ligne["dci"] == "AMOXICILLINE / ACIDE CLAVULANIQUE"
    assert ligne["dosage"] == "500 / 125"
    assert ligne["dosage_valeur"] == 500


def test_prix_interdits_absents(brut):
    assert not {"prix_hopital", "base_remboursement"} & set(preparer(brut, COLONNES).columns)


def test_accents_relus_a_l_identique(brut, tmp_path):
    df = preparer(brut, COLONNES)
    df.to_csv(tmp_path / "c.csv", index=False, encoding="utf-8")
    relu = pd.read_csv(tmp_path / "c.csv", encoding="utf-8")
    assert relu["nom"].tolist() == ["Daily Gé", "B"]
    assert relu["forme"].tolist() == df["forme"].tolist()


def test_decoupage_reproductible_et_sans_recouvrement():
    df = pd.DataFrame({"code": range(100)})
    train, test = decouper(df, 0.2, 42)
    assert len(test) == 20
    assert set(train["code"]) | set(test["code"]) == set(range(100))
    assert test.equals(decouper(df, 0.2, 42)[1])
