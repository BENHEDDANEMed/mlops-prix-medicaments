# Prix des médicaments au Maroc — pipeline MLOps

Projet de contrôle continu du module **Déploiement d'IA** (5IASD, EMSI, 2026-2027).
Encadrant : Prof. H. Naciri.

## Problématique

Peut-on estimer le prix public de vente (PPV) d'un médicament à partir de ses
caractéristiques, et repérer et expliquer ceux dont le prix s'écarte fortement
de celui de leurs équivalents ?

Données : « Référentiel des médicaments » de la CNOPS sur
[data.gov.ma](https://data.gov.ma/) (licence ODbL).

## Équipe

| Membre | Rôle |
|---|---|
| BENHEDDANE Mohamed | Pipeline, automatisation et déploiement |
| BAQLOUL Zineb | Données, exploration et interface |
| DRISSI Yassir | Modèles et explicabilité |

## Démarrage (Windows PowerShell)

```powershell
git clone https://github.com/BENHEDDANEMed/mlops-prix-medicaments.git
cd mlops-prix-medicaments
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
pytest -q
```

## Données

Le fichier brut n'est pas dans Git. DVC le télécharge depuis data.gov.ma :

```powershell
dvc update data/raw/ref-des-medicaments.xlsx.dvc
python src/inspecter.py
```

`git status` ne doit montrer aucun changement ensuite : sinon, le fichier a changé
sur le portail. Le rapport est dans `reports/inspection.json`.

## Organisation

- Une branche par tâche : `prenom/tache-N` (exemple : `zineb/tache-2`).
- Chaque Pull Request est relue par un autre membre et fusionnée quand la CI est verte.
- Le dossier de projet (idée générale, cahier des charges, tâches) est dans `docs/`.