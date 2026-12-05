"""T14 : verifier SHAP avec LIME, comparer au modele lisible, ecrire une phrase simple.

Sorties dans reports/ :
- lime_stabilite.json  : poids LIME du fil rouge sur 5 graines, variables stables ou non (EF-23)
- comparaison_lisible.md : foret contre Ridge, ecart de performance et lisibilite (EF-24)
- phrase_fil_rouge.txt : explication en francais simple, contributions stables seulement (EF-26)

Usage :
    python -m src.verifier_explications            # modele @production, vraies donnees
    python -m src.verifier_explications --fictif
"""
from __future__ import annotations

import argparse
import json

import numpy as np
import pandas as pd
from lime.lime_tabular import LimeTabularExplainer

from src.commun import ENTREE_API, NUMERIQUES, PARAMS, RACINE, VARIABLES, separer_X_y
from src.expliquer import Explicateur

NOMS_FR = {
    "dci": "sa molecule", "forme": "sa forme", "dosage_unite": "l'unite de dosage",
    "statut": "son statut princeps ou generique", "dosage_valeur": "son dosage",
    "nb_unites": "le nombre d'unites par boite", "taux_remboursement": "son taux de remboursement",
}


# ----------------------------------------------------------------------------- LIME
def poids_lime(explicateur: Explicateur, fond: pd.DataFrame, medicament: dict, graine: int) -> dict:
    """Poids LIME (en DH) de chaque variable pour un medicament, avec une graine donnee.
    LIME travaille sur les memes codes numeriques que l'Explicateur SHAP."""
    Z_fond = explicateur._coder(fond)
    medianes = np.nanmedian(Z_fond, axis=0)
    Z_fond = np.where(np.isnan(Z_fond), medianes, Z_fond)  # LIME refuse les valeurs manquantes
    x = pd.DataFrame([{v: medicament.get(v) for v in VARIABLES}])
    z = explicateur._coder(x)[0]
    z = np.where(np.isnan(z), medianes, z)
    categ = [i for i, v in enumerate(VARIABLES) if v not in NUMERIQUES]
    lime = LimeTabularExplainer(
        Z_fond, mode="regression", feature_names=VARIABLES, categorical_features=categ,
        discretize_continuous=True, random_state=graine,
    )
    exp = lime.explain_instance(z, explicateur._predire_codes, num_features=len(VARIABLES),
                                num_samples=2000)
    liste = exp.local_exp[1]  # en regression, la cle 1 porte les poids dans le sens du prix
    return {VARIABLES[i]: float(w) for i, w in liste}


def stabilite(poids_par_graine: list[dict], effets_shap: dict) -> dict:
    """Une variable est stable si son poids LIME garde le meme signe sur toutes les graines,
    varie peu (ecart-type < moitie de la moyenne) et va dans le meme sens que SHAP."""
    resultat = {}
    for v in VARIABLES:
        w = np.array([p[v] for p in poids_par_graine])
        moyenne, ecart = float(w.mean()), float(w.std())
        meme_signe = bool(np.all(w > 0) or np.all(w < 0))
        peu_variable = ecart < 0.5 * abs(moyenne)
        accord_shap = np.sign(moyenne) == np.sign(effets_shap[v]) or abs(effets_shap[v]) < 0.01
        resultat[v] = {
            "poids_lime_dh": [round(x, 2) for x in w], "moyenne_dh": round(moyenne, 2),
            "ecart_type_dh": round(ecart, 2), "effet_shap_dh": effets_shap[v],
            "stable": bool(meme_signe and peu_variable and accord_shap),
        }
    return resultat


# ----------------------------------------------------------------------------- phrase
def phrase_simple(explication: dict, stables: set[str], n: int = 3) -> str:
    """Phrase en francais simple a partir des contributions SHAP stables (EF-26)."""
    retenues = [c for c in explication["contributions"] if c["variable"] in stables][:n]
    debut = (f"Ce medicament est estime a {explication['prix_estime_dh']:.2f} DH, "
             f"contre {explication['prix_moyen_dh']:.2f} DH pour un medicament moyen.")
    if not retenues:
        return debut + " Aucune raison n'est assez stable pour etre citee."
    morceaux = []
    for c in retenues:
        sens = "augmente" if c["effet_dh"] > 0 else "baisse"
        valeur = f" ({c['valeur']})" if c["valeur"] is not None else ""
        morceaux.append(f"{NOMS_FR[c['variable']]}{valeur} {sens} le prix de "
                        f"{abs(c['effet_dh']):.2f} DH")
    return debut + " Principales raisons : " + " ; ".join(morceaux) + "."


# ----------------------------------------------------------------------------- modele lisible
def comparaison_lisible(lineaire, metriques: dict) -> str:
    """Markdown : ecart de performance foret / Ridge et lecture des coefficients du Ridge."""
    ridge = lineaire.regressor_.named_steps["modele"]
    noms = lineaire.regressor_.named_steps["pre"].get_feature_names_out()
    coef = pd.Series(ridge.coef_, index=noms)
    haut = coef.reindex(coef.abs().sort_values(ascending=False).index).head(8)
    f, r = metriques["foret"], metriques["lineaire"]
    lignes = [
        "# Comparaison au modele lisible (T14)", "",
        "| Modele | MAE (DH) | R2 | Lisibilite |", "|---|---|---|---|",
        f"| Foret aleatoire | {f['mae']:.2f} | {f['r2']:.3f} | Faible : 300 arbres, besoin de SHAP |",
        f"| Ridge (lineaire) | {r['mae']:.2f} | {r['r2']:.3f} | Forte : un coefficient par variable |",
        "", f"Ecart de MAE (Ridge - foret) : {r['mae'] - f['mae']:+.2f} DH.", "",
        "## Lecture des coefficients du Ridge",
        "Le modele apprend le log du prix : un coefficient c multiplie le prix par exp(c).", "",
        "| Variable (apres encodage) | Coefficient | Effet sur le prix |", "|---|---|---|",
    ]
    for nom, c in haut.items():
        lignes.append(f"| {nom} | {c:+.3f} | x {np.exp(c):.2f} |")
    lignes += ["", ("Pour les variables numeriques (dosage, nb d'unites, taux), le coefficient porte "
                   "sur log(1 + valeur) : doubler la valeur multiplie environ le prix par 2^c.")]
    return "\n".join(lignes) + "\n"


# ----------------------------------------------------------------------------- script
def main(fictif: bool = False) -> dict:
    from src.entrainer import charger_donnees
    from src.modeles import construire_modeles

    train, test, _ = charger_donnees(fictif)
    X_tr, y_tr = separer_X_y(train)
    X_te, y_te = separer_X_y(test)
    graine = PARAMS["preparation"]["graine"]
    p = PARAMS["explication"]

    if fictif:
        modele = construire_modeles()["foret"].fit(X_tr, y_tr)
    else:
        from src.expliquer import charger_modele_production

        modele, _ = charger_modele_production()
    fond = X_tr.sample(min(p["fond"], len(X_tr)), random_state=graine)
    explicateur = Explicateur(modele, fond)
    explication = explicateur.expliquer(ENTREE_API)
    effets = {c["variable"]: c["effet_dh"] for c in explication["contributions"]}

    poids = [poids_lime(explicateur, fond, ENTREE_API, g) for g in p["graines_lime"]]
    stab = stabilite(poids, effets)
    stables = {v for v, s in stab.items() if s["stable"]}

    dossier = RACINE / PARAMS["modeles"]["rapports"]
    dossier.mkdir(exist_ok=True)
    (dossier / "lime_stabilite.json").write_text(json.dumps(
        {"graines": p["graines_lime"], "variables": stab,
         "stables": sorted(stables), "instables": sorted(set(VARIABLES) - stables)},
        indent=2, ensure_ascii=False), encoding="utf-8")

    from src.commun import calculer_metriques

    modeles = construire_modeles()
    metriques = {n: calculer_metriques(y_te, modeles[n].fit(X_tr, y_tr).predict(X_te))
                 for n in ("foret", "lineaire")}
    (dossier / "comparaison_lisible.md").write_text(
        comparaison_lisible(modeles["lineaire"], metriques), encoding="utf-8")

    phrase = phrase_simple(explication, stables)
    (dossier / "phrase_fil_rouge.txt").write_text(phrase + "\n", encoding="utf-8")

    print(f"Variables stables sur {len(poids)} graines : {sorted(stables)}")
    print(f"Instables : {sorted(set(VARIABLES) - stables)}")
    print(f"MAE foret {metriques['foret']['mae']:.2f} DH, Ridge {metriques['lineaire']['mae']:.2f} DH")
    print(phrase)
    return {"stabilite": stab, "phrase": phrase}


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("--fictif", action="store_true")
    main(fictif=a.parse_args().fictif)
