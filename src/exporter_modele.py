"""T21 : exporte le modele @production pour l'API (image prix-api:2.0).

Ecrit service/modele_prod/modele.joblib (modele + fond SHAP + version) et
service/modele_prod/fil_rouge.json (prix attendu du medicament fil rouge, ENF-02).
Le dossier n'est pas dans Git (modele = resultat du pipeline) ; il est copie dans l'image Docker.

Usage : python -m src.exporter_modele
"""
from __future__ import annotations

import json
import sys

import joblib
import pandas as pd

from src.commun import ENTREE_API, PARAMS, RACINE, separer_X_y
from src.expliquer import Explicateur

DOSSIER = RACINE / "service" / "modele_prod"


def exporter(dossier=None) -> str | None:
    import mlflow

    from src.registre import NOM, client, version_alias

    dossier = dossier or DOSSIER
    c = client()
    version = version_alias(c, "production")
    if version is None:
        print("Aucune version @production : lancer src.evaluer puis src.promouvoir")
        return None
    modele = mlflow.sklearn.load_model(f"models:/{NOM}@production")
    type_modele = c.get_model_version(NOM, version).tags.get("modele", "inconnu")

    train = pd.read_csv(RACINE / PARAMS["preparation"]["train"], encoding="utf-8")
    X, _ = separer_X_y(train)
    fond = X.sample(min(PARAMS["explication"]["fond"], len(X)),
                    random_state=PARAMS["preparation"]["graine"])

    dossier.mkdir(parents=True, exist_ok=True)
    # fond en simples dictionnaires : relisible sans dependre du format interne de pandas
    joblib.dump({"modele": modele, "fond": fond.astype(object).to_dict("records"),
                 "version": version, "type": type_modele},
                dossier / "modele.joblib")
    prix = Explicateur(modele, fond).predire(ENTREE_API)
    (dossier / "fil_rouge.json").write_text(json.dumps(
        {"version": version, "medicament": ENTREE_API, "prix_estime_dh": round(prix, 2)},
        indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"{NOM} v{version} ({type_modele}) exporte dans {dossier}")
    print(f"Prix fil rouge attendu partout (poste, Docker, Kubernetes) : {prix:.2f} DH")
    return version


if __name__ == "__main__":
    sys.exit(0 if exporter() else 1)
