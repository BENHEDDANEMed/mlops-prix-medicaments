"""Choix du modele servi par l'API (T21).

- service/modele_prod/modele.joblib present (exporte par src.exporter_modele) :
  vrai modele @production, prix et explications SHAP en dirhams ;
- sinon : modele factice (CI, image construite sans modele), comme en T17.

Les deux exposent la meme interface : VERSION, predire(dict), expliquer(dict).
"""
from __future__ import annotations

from pathlib import Path

DOSSIER = Path(__file__).parent / "modele_prod"


class ModeleReel:
    def __init__(self, paquet: dict):
        import pandas as pd

        from src.commun import NUMERIQUES
        from src.expliquer import Explicateur  # charge pandas, scikit-learn et shap

        self.VERSION = f"v{paquet['version']}"
        self.type = paquet.get("type", "inconnu")
        fond = pd.DataFrame(paquet["fond"])
        fond[NUMERIQUES] = fond[NUMERIQUES].astype(float)
        self._explicateur = Explicateur(paquet["modele"], fond)

    def predire(self, medicament: dict) -> float:
        return self._explicateur.predire(medicament)

    def expliquer(self, medicament: dict) -> dict:
        return self._explicateur.expliquer(medicament)


def charger(dossier: Path = DOSSIER):
    fichier = dossier / "modele.joblib"
    if fichier.exists():
        import joblib

        return ModeleReel(joblib.load(fichier))
    from service import modele_factice

    return modele_factice


modele = charger()
