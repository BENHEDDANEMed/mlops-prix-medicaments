"""Tests de T14 : stabilite LIME, phrase simple, modele lisible."""
from src.commun import ENTREE_API, VARIABLES, separer_X_y
from src.expliquer import Explicateur
from src.fictif import generer
from src.modeles import construire_modeles
from src.verifier_explications import (
    comparaison_lisible,
    phrase_simple,
    poids_lime,
    stabilite,
)

EFFETS = {v: 0.0 for v in VARIABLES} | {"dci": -10.0, "statut": 5.0}


def _poids(dci, statut):
    return {v: 0.0 for v in VARIABLES} | {"dci": dci, "statut": statut}


def test_stable_si_meme_signe_peu_variable_et_d_accord_avec_shap():
    poids = [_poids(-9, 4), _poids(-10, -3), _poids(-11, 6), _poids(-10, 5), _poids(-9, -2)]
    s = stabilite(poids, EFFETS)
    assert s["dci"]["stable"]          # toujours negatif, comme SHAP
    assert not s["statut"]["stable"]   # change de signe selon la graine


def test_instable_si_lime_contredit_shap():
    poids = [_poids(9, 5)] * 5          # LIME dit +9 DH, SHAP dit -10 DH
    assert not stabilite(poids, EFFETS)["dci"]["stable"]


def test_phrase_n_utilise_que_les_contributions_stables():
    explication = {"prix_estime_dh": 20.0, "prix_moyen_dh": 50.0, "contributions": [
        {"variable": "dosage_valeur", "valeur": 500.0, "effet_dh": -25.0},
        {"variable": "dci", "valeur": "PARACETAMOL", "effet_dh": -10.0},
        {"variable": "statut", "valeur": "G", "effet_dh": 5.0},
    ]}
    phrase = phrase_simple(explication, stables={"dci", "statut"})
    assert "dosage" not in phrase                   # instable : absent
    assert "PARACETAMOL" in phrase and "10.00 DH" in phrase
    assert phrase.startswith("Ce medicament est estime a 20.00 DH")


def test_lime_et_modele_lisible_sur_jeu_fictif():
    X, y = separer_X_y(generer(n=300, graine=42))
    m = construire_modeles()
    foret, lineaire = m["foret"].fit(X, y), m["lineaire"].fit(X, y)
    fond = X.sample(20, random_state=42)
    poids = poids_lime(Explicateur(foret, fond), fond, ENTREE_API, graine=0)
    assert set(poids) == set(VARIABLES)
    md = comparaison_lisible(lineaire, {"foret": {"mae": 20, "r2": 0.9},
                                        "lineaire": {"mae": 15, "r2": 0.95}})
    assert "Ecart de MAE" in md and "| Ridge" in md
