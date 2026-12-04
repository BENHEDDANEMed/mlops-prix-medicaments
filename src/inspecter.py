"""Inspection du fichier brut de la CNOPS (T2) : python src/inspecter.py"""
import json
from pathlib import Path

import pandas as pd
import yaml


def inspecter(df: pd.DataFrame, colonnes: dict[str, str]) -> dict:
    """Decrit le fichier brut sans le modifier."""
    absentes = [c for c in colonnes.values() if c not in df.columns]
    if absentes:
        raise ValueError(f"Colonnes absentes du fichier : {absentes}")

    dosage = df[colonnes["dosage_valeur"]]
    dosage_nombre = pd.to_numeric(dosage, errors="coerce")
    sans_code = df.drop(columns=colonnes["code"])
    return {
        "lignes": len(df),
        "colonnes": {
            c: {
                "type": str(df[c].dtype),
                "manquantes": int(df[c].isna().sum()),
                "valeurs_distinctes": int(df[c].nunique()),
            }
            for c in df.columns
        },
        "codes_en_double": int(df[colonnes["code"]].duplicated().sum()),
        "doublons_hors_code": int(sans_code.duplicated().sum()),
        "ppv_nuls": int((df[colonnes["ppv"]] == 0).sum()),
        "dosages_non_numeriques": int((dosage.notna() & dosage_nombre.isna()).sum()),
        "statuts": df[colonnes["statut"]].value_counts().to_dict(),
        "taux_remboursement": df[colonnes["taux_remboursement"]].value_counts().to_dict(),
    }


def main() -> None:
    params = yaml.safe_load(Path("params.yaml").read_text(encoding="utf-8"))["donnees"]
    rapport = inspecter(pd.read_excel(params["brut"]), params["colonnes"])
    Path(params["inspection"]).write_text(
        json.dumps(rapport, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"{rapport['lignes']} lignes, rapport dans {params['inspection']}")
    if rapport["lignes"] < params["lignes_min"]:
        raise SystemExit(f"Moins de {params['lignes_min']} lignes : revoir le dossier")


if __name__ == "__main__":
    main()
