"""T9 (2/3) : promeut @staging en @production si la regle de qualite est respectee.

L'ancienne production recoit l'alias @precedente (pour retour_arriere.py).
Code de sortie : 0 si promu, 1 si refuse (utilisable par Prefect et la CI).

Usage : python -m src.promouvoir
"""
from __future__ import annotations

import sys

from src.registre import NOM, client, lire_metriques, respecte_qualite, version_alias


def promouvoir() -> bool:
    m = lire_metriques()
    ok, raisons = respecte_qualite(m["candidat"], m["reference"])
    if not ok:
        print("Promotion refusee : " + " ; ".join(raisons))
        return False

    c = client()
    candidat = version_alias(c, "staging")
    if candidat is None:
        print("Aucune version @staging : lancer d'abord src.evaluer")
        return False
    actuelle = version_alias(c, "production")
    if actuelle == candidat:
        print(f"Version {candidat} deja en production")
        return True
    if actuelle is not None:
        c.set_registered_model_alias(NOM, "precedente", actuelle)
    c.set_registered_model_alias(NOM, "production", candidat)
    print(f"{NOM} : version {candidat} @production (precedente : {actuelle})")
    return True


if __name__ == "__main__":
    sys.exit(0 if promouvoir() else 1)
