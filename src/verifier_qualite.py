"""T10 : porte qualite du pipeline (EF-28, EF-30, EF-31).

Lit reports/metrics.json (ecrit par src.evaluer) et applique la regle unique
registre.respecte_qualite, la meme que promouvoir.py et Prefect (T16).
Ne touche pas au registre MLflow : la CI peut l'appeler sans rien promouvoir.

Code de sortie 0 si le candidat passe, 1 sinon : la CI devient rouge et bloque la PR.
Dans GitHub Actions, un tableau des resultats est ajoute au resume du job.

Usage : python -m src.verifier_qualite
"""
from __future__ import annotations

import os
import sys

from src.commun import PARAMS
from src.registre import lire_metriques, respecte_qualite


def resume_markdown(m: dict, ok: bool, raisons: list[str]) -> str:
    """Tableau lisible du controle qualite, pour le resume du job GitHub Actions."""
    q = PARAMS["qualite"]
    metrique = q.get("metrique", "r2")
    c, r = m["candidat"], m["reference"]
    lignes = [
        "## Porte qualite",
        "",
        "| Critere | Candidat (" + m["meilleur"] + ") | Exigence |",
        "|---|---|---|",
        f"| {metrique} | {c[metrique]:.3f} | >= {q['r2_min']} |",
        f"| MAE (DH) | {c['mae']:.2f} | < reference {r['mae']:.2f} |",
        "",
        "**Resultat : " + ("accepte**" if ok else "refuse** (" + " ; ".join(raisons) + ")"),
    ]
    return "\n".join(lignes) + "\n"


def verifier(m: dict | None = None) -> bool:
    m = m or lire_metriques()
    ok, raisons = respecte_qualite(m["candidat"], m["reference"])
    texte = resume_markdown(m, ok, raisons)
    print(texte)
    resume = os.environ.get("GITHUB_STEP_SUMMARY")
    if resume:
        with open(resume, "a", encoding="utf-8") as f:
            f.write(texte)
    return ok


if __name__ == "__main__":
    sys.exit(0 if verifier() else 1)
