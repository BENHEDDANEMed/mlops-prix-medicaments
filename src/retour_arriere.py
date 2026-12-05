"""T9 (3/3) : retour arriere de @production.

Sans argument : @production revient sur @precedente (et les deux sont echangees,
donc relancer la commande annule le retour arriere).
Avec --version N : @production pointe sur la version N.

Usage : python -m src.retour_arriere [--version N]
"""
from __future__ import annotations

import argparse
import sys

from src.registre import NOM, client, version_alias


def retour_arriere(version: str | None = None) -> bool:
    c = client()
    actuelle = version_alias(c, "production")
    cible = version or version_alias(c, "precedente")
    if cible is None:
        print("Aucune version precedente connue : preciser --version N")
        return False
    c.get_model_version(NOM, cible)  # erreur claire si la version n'existe pas
    c.set_registered_model_alias(NOM, "production", cible)
    if actuelle is not None and actuelle != cible:
        c.set_registered_model_alias(NOM, "precedente", actuelle)
    print(f"{NOM} : @production {actuelle} -> {cible}")
    return True


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("--version")
    sys.exit(0 if retour_arriere(a.parse_args().version) else 1)
