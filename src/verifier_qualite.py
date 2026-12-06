"""T10 : applique la regle de qualite a reports/metrics.json (sortie de src.evaluer).

Meme regle que src.promouvoir et le workflow Prefect (EF-28) : respecte_qualite de src/registre.py.
Code de sortie 0 si le modele est accepte, 1 sinon (etape rouge dans GitHub Actions).

Usage : python -m src.verifier_qualite
"""
from __future__ import annotations

import sys

from src.commun import PARAMS
from src.registre import lire_metriques, respecte_qualite


def verifier() -> bool:
    m = lire_metriques()
    q = PARAMS["qualite"]
    metrique = q.get("metrique", "r2")
    c, ref = m["candidat"], m["reference"]
    print(f"Candidat {m['meilleur']} : {metrique} = {c[metrique]:.3f} (seuil {q['r2_min']}), "
          f"MAE = {c['mae']:.2f} DH (reference {ref['mae']:.2f} DH)")
    ok, raisons = respecte_qualite(c, ref)
    print("OK : modele accepte" if ok else "ECHEC : modele refuse (" + " ; ".join(raisons) + ")")
    return ok


if __name__ == "__main__":
    sys.exit(0 if verifier() else 1)
