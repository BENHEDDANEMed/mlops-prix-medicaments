"""T15 : publie MODEL_CARD.md avec la version @production du registre MLflow (EF-25, ENF-05).

- la carte devient la description de la version (visible dans l'onglet Models de MLflow) ;
- elle est archivee comme artefact du run qui a produit cette version ;
- tags de tracabilite : empreinte de la carte et commit Git.

Usage : python -m src.publier_card
"""
from __future__ import annotations

import hashlib
import subprocess
import sys

import mlflow

from src.registre import NOM, RACINE, client, version_alias


def commit_git() -> str:
    try:
        return subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=RACINE,
                              capture_output=True, text=True, check=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        return "inconnu"


def publier(chemin=None) -> str | None:
    """Attache la carte a la version @production ; renvoie son numero, ou None s'il n'y en a pas."""
    chemin = chemin or RACINE / "MODEL_CARD.md"
    carte = chemin.read_text(encoding="utf-8")
    c = client()
    version = version_alias(c, "production")
    if version is None:
        print("Aucune version @production : lancer d'abord src.evaluer puis src.promouvoir")
        return None

    v = c.get_model_version(NOM, version)
    if v.run_id:
        with mlflow.start_run(run_id=v.run_id):
            mlflow.log_artifact(str(chemin))
    c.update_model_version(NOM, version, description=carte)
    c.set_model_version_tag(NOM, version, "model_card", hashlib.sha256(carte.encode()).hexdigest()[:12])
    c.set_model_version_tag(NOM, version, "commit", commit_git())
    print(f"Model Card publiee sur {NOM} v{version} (@production)")
    return version


if __name__ == "__main__":
    sys.exit(0 if publier() else 1)
