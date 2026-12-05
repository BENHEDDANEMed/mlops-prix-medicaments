"""Tests des prix anormaux par equivalents (T11)."""
import pandas as pd
import pytest

from src.anomalies import rapport_equivalents


def medicament(code, ppv, statut="G", dci="AMOXICILLINE", dosage="500", nb_unites=16):
    return {"code": code, "nom": f"M{code}", "dci": dci, "dosage": dosage, "dosage_unite": "MG",
            "forme": "GELULE", "statut": statut, "nb_unites": nb_unites, "ppv": ppv}


def rapport(lignes):
    return rapport_equivalents(pd.DataFrame(lignes), min_equivalents=2, seuil=2.0).set_index("code")


def test_princeps_quatre_fois_ses_generiques():
    r = rapport([medicament(1, 40, "P"), medicament(2, 10), medicament(3, 10), medicament(4, 10)])
    assert r.loc[1, "rapport_equivalents"] == pytest.approx(4)
    assert r.loc[1, "nb_equivalents"] == 3
    assert r.loc[1, "signale_equivalents"]
    assert not r.loc[2, "signale_equivalents"]


def test_medicament_sans_equivalent_non_signale():
    r = rapport([medicament(1, 40, dci="SEUL"), medicament(2, 10), medicament(3, 10)])
    assert r.loc[1, "nb_equivalents"] == 0
    assert pd.isna(r.loc[1, "rapport_equivalents"])
    assert not r.loc[1, "signale_equivalents"]


def test_un_seul_equivalent_ne_suffit_pas():
    r = rapport([medicament(1, 40, "P"), medicament(2, 10)])
    assert not r.loc[1, "signale_equivalents"]


def test_autre_dosage_ou_forme_pas_equivalent():
    r = rapport([medicament(1, 40, "P"), medicament(2, 10, dosage="1000"), medicament(3, 10, dosage="1000")])
    assert r.loc[1, "nb_equivalents"] == 0


def test_autre_taille_de_boite_pas_equivalent():
    r = rapport([medicament(1, 40, nb_unites=32), medicament(2, 10), medicament(3, 10)])
    assert r.loc[1, "nb_equivalents"] == 0


def test_prix_tres_bas_aussi_signale():
    r = rapport([medicament(1, 2), medicament(2, 10), medicament(3, 10)])
    assert r.loc[1, "rapport_equivalents"] == pytest.approx(0.2)
    assert r.loc[1, "signale_equivalents"]
