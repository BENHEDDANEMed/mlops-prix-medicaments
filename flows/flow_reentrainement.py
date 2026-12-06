"""T16 : workflow Prefect de reentrainement (comme au TP6).

rejouer -> lire les metriques -> valider (regle de qualite) -> promouvoir -> notifier.
Si la regle n'est pas respectee, « valider » echoue : rien n'est promu, @production reste inchangee.

- execution normale : dvc repro (tout le pipeline, budgets FLAML de params.yaml) ;
- Quick run de demo : budget_flaml=10 -> entrainement + FLAML court + evaluation, sans dvc repro.

Usage : python flows/flow_reentrainement.py            (execution directe)
        prefect deploy --all                           (deploiement planifie, voir prefect.yaml)
"""
from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

from prefect import flow, get_run_logger, task

RACINE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RACINE))  # le worker peut lancer le flow depuis un autre dossier


def _lancer(*arguments: str) -> str:
    r = subprocess.run([sys.executable, *arguments], cwd=RACINE, capture_output=True,
                       text=True, encoding="utf-8", errors="replace", check=False)
    get_run_logger().info(r.stdout[-1500:])
    if r.returncode != 0:
        raise RuntimeError(r.stderr[-800:])
    return r.stdout


@task(retries=2, retry_delay_seconds=10)  # 2 reessais si le pipeline echoue (reseau, fichier verrouille)
def rejouer(budget_flaml: int | None) -> str:
    if budget_flaml is None:
        _lancer("-m", "dvc", "repro")
        return "dvc repro"
    _lancer("-m", "src.entrainer")
    _lancer("-m", "src.entrainer_automl", "--budgets", str(budget_flaml))
    _lancer("-m", "src.evaluer")
    return f"entrainement + FLAML {budget_flaml} s + evaluation"


@task
def lire_metriques() -> dict:
    from src.registre import lire_metriques as lire

    return lire()


@task  # aucun reessai : un modele refuse le restera
def valider(m: dict) -> None:
    from src.registre import respecte_qualite

    ok, raisons = respecte_qualite(m["candidat"], m["reference"])
    if not ok:
        raise ValueError(f"{m['meilleur']} refuse : " + " ; ".join(raisons))
    get_run_logger().info(f"{m['meilleur']} accepte : r2_log {m['candidat']['r2_log']:.3f}, "
                          f"MAE {m['candidat']['mae']:.2f} DH < reference {m['reference']['mae']:.2f} DH")


@task
def promouvoir() -> str:
    from src.registre import client, version_alias

    _lancer("-m", "src.promouvoir")
    if (RACINE / "MODEL_CARD.md").exists():
        _lancer("-m", "src.publier_card")
    return version_alias(client(), "production")


@task
def notifier(m: dict, version: str) -> None:
    get_run_logger().info(
        f"NOTIFICATION equipe : prix-medicaments v{version} en @production ({m['meilleur']}, "
        f"MAE {m['candidat']['mae']:.2f} DH, MAPE {m['candidat']['mape']:.1f} %)")


@flow(name="reentrainement-prix-medicaments", log_prints=True)
def reentrainement(budget_flaml: int | None = None) -> str:
    # Le worker peut lancer le flow depuis un autre dossier : MLflow (sqlite:///mlflow.db),
    # params.yaml et reports/ sont des chemins relatifs a la racine du depot.
    os.chdir(RACINE)
    rejouer(budget_flaml)
    m = lire_metriques()
    valider(m)  # leve une erreur -> promouvoir et notifier ne s'executent pas
    version = promouvoir()
    notifier(m, version)
    return version


if __name__ == "__main__":
    reentrainement(budget_flaml=10)
