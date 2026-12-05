"""Jeu de donnees fictif au format du contrat (T3).

Sert a tester les modeles et l'API avant d'avoir les vraies donnees preparees.
Les prix suivent une structure plausible : molecule, dosage, nombre d'unites,
forme et statut princeps/generique, plus un bruit log-normal.

Usage : python -m src.fictif --n 50 --sortie tests/donnees/fictif.csv
"""
from __future__ import annotations

import argparse

import numpy as np
import pandas as pd

from src.commun import COLONNES_PREPAREES

# molecule : (prix de base en DH, dosages possibles, unite)
MOLECULES = {
    "PARACETAMOL": (6.0, [500, 1000], "MG"),
    "AMOXICILLINE": (14.0, [500, 1000], "MG"),
    "IBUPROFENE": (9.0, [200, 400], "MG"),
    "OMEPRAZOLE": (35.0, [20, 40], "MG"),
    "METFORMINE": (12.0, [500, 850, 1000], "MG"),
    "ATORVASTATINE": (70.0, [10, 20, 40], "MG"),
    "AMLODIPINE": (45.0, [5, 10], "MG"),
    "SALBUTAMOL": (30.0, [100], "MCG"),
    "INSULINE GLARGINE": (320.0, [100], "UI"),
    "CLOPIDOGREL": (110.0, [75], "MG"),
}
FORMES = {"COMPRIME": 1.0, "GELULE": 1.05, "SIROP": 0.9, "INJECTABLE": 2.2, "SUSPENSION": 0.95}
UNITES_BOITE = [10, 14, 16, 20, 28, 30]


def generer(n: int = 50, graine: int = 42) -> pd.DataFrame:
    rng = np.random.default_rng(graine)
    noms = list(MOLECULES)
    lignes = []
    for i in range(n):
        dci = noms[i % len(noms)] if i < len(noms) else rng.choice(noms)
        base, dosages, unite = MOLECULES[dci]
        dosage = float(rng.choice(dosages))
        forme = str(rng.choice(list(FORMES)))
        nb = int(rng.choice(UNITES_BOITE))
        statut = "P" if rng.random() < 0.3 else "G"
        taux = float(rng.choice([0, 70]))
        prix = (
            base
            * (dosage / dosages[0]) ** 0.4
            * (nb / 20) ** 0.7
            * FORMES[forme]
            * (1.9 if statut == "P" else 1.0)
            * rng.lognormal(0, 0.12)
        )
        lignes.append({
            "code": 100000 + i,
            "nom": f"{dci[:8]} {int(dosage)} {forme[:4]} {i:03d}",
            "dci": dci, "dosage_valeur": dosage, "dosage_unite": unite, "forme": forme,
            "presentation": f"BOITE DE {nb}", "ppv": round(prix, 2), "statut": statut,
            "taux_remboursement": taux, "dosage": f"{int(dosage)}", "nb_unites": float(nb),
        })
    return pd.DataFrame(lignes)[COLONNES_PREPAREES]


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--n", type=int, default=50)
    p.add_argument("--graine", type=int, default=42)
    p.add_argument("--sortie", default="tests/donnees/fictif.csv")
    a = p.parse_args()
    generer(a.n, a.graine).to_csv(a.sortie, index=False, encoding="utf-8")
    print(f"{a.n} lignes ecrites dans {a.sortie}")
