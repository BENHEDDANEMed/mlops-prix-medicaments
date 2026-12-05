"""Tests de T12 : prix anormaux selon le modele et rapport fusionne."""
import pandas as pd

from src.anomalies_modele import analyser, fusionner, jeu_fictif_avec_anomalie


def test_prix_multiplie_par_10_est_signale():
    """Verification du dossier : un prix x10 dans le jeu fictif est signale par le modele."""
    rapport = analyser(jeu_fictif_avec_anomalie(n=400))
    ligne = rapport[rapport["code"] == 100000]
    assert len(ligne) == 1
    assert ligne["methodes"].iloc[0] in {"modele", "les deux"}
    assert ligne["rapport_modele"].iloc[0] > 3


def test_prediction_hors_echantillon_ne_recopie_pas_le_prix():
    """Si la ligne etait vue a l'entrainement, la foret predirait presque le prix x10."""
    rapport = analyser(jeu_fictif_avec_anomalie(n=400)).set_index("code")
    assert rapport.loc[100000, "prix_predit"] < rapport.loc[100000, "ppv"] / 3


def _ligne(code, eq, mo, r_mod, r_eq):
    return {"code": code, "nom": f"M{code}", "ppv": 10.0, "prix_predit": 10.0 / r_mod,
            "rapport_modele": r_mod, "rapport_equivalents": r_eq, "nb_equivalents": 3,
            "signale_equivalents": eq, "signale_modele": mo}


def test_fusion_les_deux_en_tete_puis_par_ecart():
    df = pd.DataFrame([
        _ligne(1, False, True, 8.0, 1.0),    # modele seul, gros ecart
        _ligne(2, True, True, 2.5, 3.0),     # les deux
        _ligne(3, True, False, 1.2, 0.2),    # equivalents seul, 5 fois trop bas
        _ligne(4, False, False, 1.0, 1.0),   # normal : absent du rapport
    ])
    r = fusionner(df)
    assert list(r["code"]) == [2, 1, 3]
    assert list(r["methodes"]) == ["les deux", "modele", "equivalents"]
