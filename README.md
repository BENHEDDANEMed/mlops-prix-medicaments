# Prix des médicaments au Maroc — pipeline MLOps

Projet de contrôle continu du module **Déploiement d'IA** (5IASD, EMSI, 2026-2027).
Encadrant : Prof. H. Naciri.

## Problématique

Peut-on estimer le prix public de vente (PPV) d'un médicament à partir de ses
caractéristiques, et repérer et expliquer ceux dont le prix s'écarte fortement
de celui de leurs équivalents ?

Données : « Référentiel des médicaments » de la CNOPS sur
[data.gov.ma](https://data.gov.ma/) (licence ODbL), 5 047 médicaments après préparation.

## Équipe

| Membre | GitHub | Rôle | Tâches principales |
|---|---|---|---|
| BENHEDDANE Mohamed | [@BENHEDDANEMed](https://github.com/BENHEDDANEMed) | Pipeline, automatisation et déploiement | T1 dépôt et CI, T5 pipeline DVC, T10 règle de qualité et CI complète, T16 déploiement Prefect, T17 API, T19 Docker, T20 Kubernetes (API et interface), T21 démo du vrai modèle dans Kubernetes |
| BAQLOUL Zineb | [@BAQLOULZINEB](https://github.com/BAQLOULZINEB) | Données, exploration et interface | T2 import DVC, T4 préparation, T6 exploration Orange, T11 prix anormaux, T15 Model Card, T18 interface React |
| DRISSI Yassir | [@yassir-drissi](https://github.com/yassir-drissi) | Modèles et explicabilité | T3 contrat commun, T7 modèles, T8 FLAML, T9 registre MLflow, T12 anomalies modèle, T13 SHAP, T14 LIME, T16 flow Prefect, T21 vrai modèle dans l'API |

## Résultat

Modèle en production : forêt aléatoire, **MAE 192 DH** (référence 220 DH), **R² sur le log du prix 0,73**.
Règle de promotion (`params.yaml`, `src/registre.py`) : R² log ≥ 0,6 **et** MAE plus faible que la référence.
Elle est appliquée dans la CI, dans le flow Prefect et par `src/promouvoir.py`.

## Démarrage (Windows PowerShell)

```powershell
git clone https://github.com/BENHEDDANEMed/mlops-prix-medicaments.git
cd mlops-prix-medicaments
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
pytest -q
```

## Données et pipeline (DVC)

Le fichier brut n'est pas dans Git. DVC le télécharge depuis data.gov.ma, puis rejoue
le pipeline en 9 étapes (`dvc.yaml`) :

```powershell
dvc update data/raw/ref-des-medicaments.xlsx.dvc
dvc repro
dvc metrics show
python -m src.verifier_qualite      # porte qualité : code de sortie 1 si le modèle est refusé
```

## Service (API, Docker, Kubernetes)

```powershell
python -m src.promouvoir            # @staging -> @production dans MLflow
powershell -ExecutionPolicy Bypass -File scripts\preparer_demo.ps1
```

`preparer_demo.ps1` exporte le modèle `@production`, construit l'image `prix-api:2.0`,
la charge dans le cluster kind `prix-medicaments` et vérifie que le prix du médicament
fil rouge est le même sur le poste, dans Docker et dans Kubernetes (12,90 DH).

Interface web dans le cluster :

```powershell
python -m src.exporter_interface
docker build -t prix-interface:1.0 interface
kind load docker-image prix-interface:1.0 --name prix-medicaments
kubectl apply -f k8s/interface.yaml
kubectl port-forward service/prix-interface 8081:80   # http://127.0.0.1:8081
```

## Réentraînement (Prefect)

Chaque lundi à 6 h : rejouer, lire les métriques, valider, promouvoir, notifier (`prefect.yaml`).

```powershell
powershell -ExecutionPolicy Bypass -File scripts\prefect.ps1 serveur   # terminal 1
powershell -ExecutionPolicy Bypass -File scripts\prefect.ps1 pool      # terminal 2
powershell -ExecutionPolicy Bypass -File scripts\prefect.ps1 worker    # terminal 3
powershell -ExecutionPolicy Bypass -File scripts\prefect.ps1 quick     # Quick run de démo
```

## Organisation

- Une branche par tâche : `prenom/tache-N` (exemple : `zineb/tache-2`).
- `main` est protégée : Pull Request obligatoire, relue et approuvée par un autre membre,
  avec 4 vérifications vertes (`qualite`, `image-docker`, `pipeline`, `interface`).
- Le dossier de projet (cahier des charges, tâches), le scénario de démonstration (`docs/demo.md`)
  et les captures (`docs/captures/`) sont dans `docs/`. La Model Card est dans `MODEL_CARD.md`.
