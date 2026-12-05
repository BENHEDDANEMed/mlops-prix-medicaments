"""Nettoyage du referentiel et decoupage train / test (T4) : python src/preparer.py"""
import math
import re
from pathlib import Path

import pandas as pd
import yaml
from sklearn.model_selection import train_test_split

NOMBRE = r"\d*[.,]?\d+"
# Exclus des donnees preparees : ils donneraient presque la reponse au modele
PRIX_INTERDITS = ["prix_hopital", "base_remboursement"]


def convertir_nombre(serie: pd.Series) -> pd.Series:
    """« 12,50 DH », « 1 234,50 » ou « 70% » en nombre ; vide si illisible."""
    texte = serie.astype("string").str.upper().str.replace(r"\s|DHS?|%", "", regex=True)
    # Avec une virgule decimale, le point separe les milliers
    virgule = texte.str.contains(",", na=False)
    texte = texte.mask(virgule, texte.str.replace(".", "", regex=False))
    texte = texte.str.replace(",", ".", regex=False)
    return pd.to_numeric(texte, errors="coerce").astype("float64")


def normaliser_texte(serie: pd.Series) -> pd.Series:
    """Majuscules et espaces simples, comme dans l'API."""
    return serie.str.upper().str.split().str.join(" ")


def premier_dosage(serie: pd.Series) -> pd.Series:
    """Dosage de la premiere molecule : « 500 / 125 » donne 500."""
    valeurs = convertir_nombre(serie.astype("string").str.split("/").str[0])
    return valeurs.where(valeurs > 0)


def extraire_nb_unites(presentation: str) -> float | None:
    """Contenu total : 16 comprimes, 60 (ML), 10 flacons de 5 ML = 50.

    Les litres sont convertis en ML. Le solvant, apres le « + », est ignore.
    """
    principal = presentation.upper().split("+")[0]
    nombres = [float(n.replace(",", ".")) for n in re.findall(NOMBRE, principal)]
    if not nombres:
        return None
    total = math.prod(nombres)
    return total * 1000 if re.search(r"\d\s*L\b", principal) else total


def normaliser_statut(serie: pd.Series) -> pd.Series:
    """P (princeps) ou G (generique) ; vide pour toute autre valeur."""
    initiale = serie.str.strip().str.upper().str[0]
    return initiale.where(initiale.isin(["P", "G"]))


def preparer(brut: pd.DataFrame, colonnes: dict[str, str]) -> pd.DataFrame:
    df = brut[list(colonnes.values())].set_axis(list(colonnes), axis=1)
    df = df.drop(columns=PRIX_INTERDITS)

    for colonne in ["dci", "forme", "dosage_unite", "presentation"]:
        df[colonne] = normaliser_texte(df[colonne])
    # Le dosage complet sert a comparer les equivalents (T11)
    df["dosage"] = df["dosage_valeur"].astype("string").str.replace(r"\s*/\s*", " / ", regex=True)
    df["dosage_valeur"] = premier_dosage(df["dosage_valeur"])
    df["nb_unites"] = df["presentation"].map(extraire_nb_unites)
    df["statut"] = normaliser_statut(df["statut"])
    df["taux_remboursement"] = convertir_nombre(df["taux_remboursement"])
    df["ppv"] = convertir_nombre(df["ppv"])

    df = df[df["ppv"] > 0]
    # Un meme medicament peut avoir plusieurs codes
    return df.drop_duplicates(subset=df.columns.drop("code")).reset_index(drop=True)


def decouper(df: pd.DataFrame, taille_test: float, graine: int) -> tuple[pd.DataFrame, pd.DataFrame]:
    train, test = train_test_split(df, test_size=taille_test, random_state=graine)
    return train, test


def main() -> None:
    params = yaml.safe_load(Path("params.yaml").read_text(encoding="utf-8"))
    donnees, p = params["donnees"], params["preparation"]

    brut = pd.read_excel(donnees["brut"])
    complet = preparer(brut, donnees["colonnes"])
    train, test = decouper(complet, p["taille_test"], p["graine"])
    for nom, df in [("complet", complet), ("train", train), ("test", test)]:
        df.to_csv(p[nom], index=False, encoding="utf-8")
    print(f"{len(brut)} lignes lues, {len(complet)} gardees "
          f"({len(train)} train, {len(test)} test)")


if __name__ == "__main__":
    main()
