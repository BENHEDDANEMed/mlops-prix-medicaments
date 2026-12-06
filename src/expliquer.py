"""T13 : explications SHAP en dirhams (classe Explicateur, reutilisee par l'API) et importance globale.

Principe : le prix d'un medicament = prix moyen + somme des contributions de ses 7 variables.
- prix moyen : prix estime moyen sur un fond de medicaments de reference ;
- contribution d'une variable : valeur de Shapley exacte, calculee sur le pipeline complet
  (pretraitement + modele + retour en dirhams), donc directement en DH et une seule
  contribution par variable d'origine (pas une par colonne one-hot).

Usage :
    python -m src.expliquer            # modele @production (sinon models/foret.joblib), vraies donnees
    python -m src.expliquer --fictif   # jeu fictif
"""
from __future__ import annotations

import argparse
import json

import joblib
import numpy as np
import pandas as pd
import shap
from sklearn.inspection import permutation_importance

from src.commun import ENTREE_API, NUMERIQUES, PARAMS, RACINE, VARIABLES, separer_X_y


class Explicateur:
    """Explique les prix d'un modele en dirhams.

    modele : pipeline scikit-learn qui predit en DH (sortie de construire_pipeline)
    fond   : DataFrame des 7 variables pour quelques medicaments de reference
    """

    def __init__(self, modele, fond: pd.DataFrame):
        self.modele = modele
        self.fond = fond[VARIABLES].reset_index(drop=True)
        self._categories = {c: list(pd.unique(self.fond[c].astype(object)))
                            for c in VARIABLES if c not in NUMERIQUES}
        masque = shap.maskers.Independent(self._coder(self.fond), max_samples=len(self.fond))
        self._shap = shap.explainers.Exact(self._predire_codes, masque)
        self.prix_moyen_dh = float(np.mean(self.modele.predict(self.fond)))

    # SHAP travaille sur des nombres : chaque texte (molecule, forme...) recoit un code.
    def _code(self, colonne: str, valeur) -> float:
        cats = self._categories[colonne]
        if valeur not in cats:
            cats.append(valeur)  # molecule inconnue : nouveau code, pas d'erreur
        return float(cats.index(valeur))

    def _coder(self, X: pd.DataFrame) -> np.ndarray:
        Z = X[VARIABLES].astype(object).copy()
        for c in self._categories:
            Z[c] = [self._code(c, v) for v in Z[c]]
        return Z.to_numpy(dtype=float)

    def _decoder(self, Z: np.ndarray) -> pd.DataFrame:
        X = pd.DataFrame(Z, columns=VARIABLES).astype(object)
        for c, cats in self._categories.items():
            X[c] = [cats[int(z)] for z in Z[:, VARIABLES.index(c)]]
        X[NUMERIQUES] = X[NUMERIQUES].astype(float)
        return X

    def _predire_codes(self, Z: np.ndarray) -> np.ndarray:
        return self.modele.predict(self._decoder(np.atleast_2d(Z)))

    def contributions(self, X: pd.DataFrame) -> np.ndarray:
        """Matrice (n medicaments x 7 variables) des contributions en DH."""
        return self._shap(self._coder(X), silent=True).values

    def predire(self, medicament: dict) -> float:
        """Prix estime en DH pour un medicament (dictionnaire au format de l'API)."""
        x = pd.DataFrame([{v: medicament.get(v) for v in VARIABLES}])
        x[NUMERIQUES] = x[NUMERIQUES].astype(float)
        return float(self.modele.predict(x)[0])

    def expliquer(self, medicament: dict) -> dict:
        """Explication au format de la route /explain (meme format que service/modele_factice.py)."""
        x = pd.DataFrame([{v: medicament.get(v) for v in VARIABLES}])
        x[NUMERIQUES] = x[NUMERIQUES].astype(float)
        effets = self.contributions(x)[0]
        prix = float(self.modele.predict(x)[0])
        return {
            "prix_estime_dh": round(prix, 2),
            "prix_moyen_dh": round(self.prix_moyen_dh, 2),
            "contributions": [
                {"variable": v, "valeur": medicament.get(v), "effet_dh": round(float(e), 2)}
                for v, e in sorted(zip(VARIABLES, effets, strict=True), key=lambda ve: -abs(ve[1]))
            ],
        }


# ----------------------------------------------------------------------------- script
def charger_modele_production():
    """Modele @production du registre MLflow ; a defaut la foret de T7."""
    import mlflow

    from src.registre import NOM, client, version_alias

    if version_alias(client(), "production") is not None:
        return mlflow.sklearn.load_model(f"models:/{NOM}@production"), "@production"
    return joblib.load(RACINE / PARAMS["modeles"]["dossier"] / "foret.joblib"), "foret.joblib"


def importance_globale(explicateur: Explicateur, modele, X_test, y_test, dossier) -> dict:
    """EF-21 : SHAP global (moyenne des |contributions|) et importance par permutation."""
    import matplotlib.pyplot as plt  # ici seulement : l'API n'a pas besoin de matplotlib
    p = PARAMS["explication"]
    graine = PARAMS["preparation"]["graine"]
    echantillon = X_test.sample(min(p["n_global"], len(X_test)), random_state=graine)
    shap_global = np.abs(explicateur.contributions(echantillon)).mean(axis=0)
    perm = permutation_importance(modele, X_test, y_test, scoring="neg_mean_absolute_error",
                                  n_repeats=5, random_state=graine)
    resultat = {
        "shap_moyen_abs_dh": dict(zip(VARIABLES, shap_global.round(2).tolist(), strict=True)),
        "permutation_hausse_mae_dh": dict(zip(VARIABLES, perm.importances_mean.round(2).tolist(),
                                              strict=True)),
    }
    for nom, valeurs, titre in [
        ("shap_global.png", resultat["shap_moyen_abs_dh"], "SHAP global : effet moyen sur le prix (DH)"),
        ("permutation.png", resultat["permutation_hausse_mae_dh"],
         "Permutation : hausse de l'erreur MAE (DH)"),
    ]:
        ordre = sorted(valeurs, key=valeurs.get)
        fig, ax = plt.subplots(figsize=(6, 3.5))
        ax.barh(ordre, [valeurs[v] for v in ordre])
        ax.set_title(titre)
        fig.tight_layout()
        fig.savefig(dossier / nom, dpi=120)
        plt.close(fig)
    return resultat


def main(fictif: bool = False) -> dict:
    from src.entrainer import charger_donnees

    train, test, _ = charger_donnees(fictif)
    X_tr, _ = separer_X_y(train)
    X_te, y_te = separer_X_y(test)
    if fictif:
        from src.modeles import construire_modeles

        modele, source = construire_modeles()["foret"].fit(*separer_X_y(train)), "foret (fictif)"
    else:
        modele, source = charger_modele_production()

    p = PARAMS["explication"]
    fond = X_tr.sample(min(p["fond"], len(X_tr)), random_state=PARAMS["preparation"]["graine"])
    explicateur = Explicateur(modele, fond)
    dossier = RACINE / PARAMS["modeles"]["rapports"]
    dossier.mkdir(exist_ok=True)

    sortie = {"modele": source, "importance": importance_globale(explicateur, modele, X_te, y_te, dossier),
              "fil_rouge": explicateur.expliquer(ENTREE_API)}

    anormaux = dossier / "prix_anormaux.csv"
    if anormaux.exists():  # EF-22 : expliquer aussi les premiers prix anormaux
        cas = pd.read_csv(anormaux).head(p["n_anomalies"])
        sortie["prix_anormaux"] = [
            {"nom": r["nom"], "ppv_reel_dh": r["ppv"], **explicateur.expliquer(r.to_dict())}
            for _, r in cas.iterrows()
        ]

    (dossier / "explications.json").write_text(json.dumps(sortie, indent=2, ensure_ascii=False),
                                               encoding="utf-8")
    fr = sortie["fil_rouge"]
    print(f"Modele explique : {source}")
    print(f"Fil rouge : prix moyen {fr['prix_moyen_dh']} DH -> prix estime {fr['prix_estime_dh']} DH")
    for c in fr["contributions"]:
        print(f"  {c['variable']:20s} {c['valeur']!s:12s} {c['effet_dh']:+8.2f} DH")
    print(f"Figures : {dossier / 'shap_global.png'}, {dossier / 'permutation.png'}")
    return sortie


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("--fictif", action="store_true")
    main(fictif=a.parse_args().fictif)
