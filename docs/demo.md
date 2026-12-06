# Scénario de démonstration (T21) – 3 minutes

La chaîne complète dure plus de 3 minutes : la démo est **en direct mais préparée**.
Une vidéo de secours (T23) suit exactement ce minutage.

## Avant la présentation (la veille et 30 min avant)

1. Pipeline rejoué : `dvc repro` (ou `python -m src.entrainer`, `src.evaluer`, `src.promouvoir`).
2. `powershell -ExecutionPolicy Bypass -File scripts\preparer_demo.ps1` :
   export du modèle `@production`, image `prix-api:2.0`, `kind load`, mise à jour du Deployment,
   et contrôle du **même prix fil rouge** sur le poste, dans Docker et dans Kubernetes.
3. Fenêtres ouvertes, dans cet ordre : GitHub (onglet Actions), Prefect, MLflow (onglet Models),
   terminal `kubectl get pods -w`, interface web.
4. Mémoire des pods : avec le vrai modèle (forêt + SHAP), l'API utilise ~360 Mo.
   Dans `k8s/deployment.yaml` : `requests.memory: 384Mi`, `limits.memory: 768Mi`.

## Déroulé (6 étapes, ~3 min)

| Temps | Étape | Ce qu'on montre | Ce qu'on dit |
|---|---|---|---|
| 0:00 | 1. Push | Un petit commit poussé sur une branche, Pull Request ouverte | « Tout changement passe par une PR relue. » |
| 0:20 | 2. CI | GitHub Actions : ruff, tests, règle de qualité, image Docker | « La CI refuse un modèle qui ne bat pas la référence. » |
| 0:50 | 3. Prefect | Quick run du flow de réentraînement (budget FLAML court) | « Chaque lundi 6 h : rejouer, valider, promouvoir. » |
| 1:20 | 4. MLflow | Onglet Models : versions, alias `@production`, Model Card | « Le modèle servi est tracé jusqu'aux données et au commit. » |
| 1:50 | 5. Kubernetes | `kubectl get pods -w` : mise à jour v1 → v2 sans coupure ; bonus : supprimer un pod | « Deux réplicas, sonde /health, zéro erreur pendant la mise à jour. » |
| 2:30 | 6. Interface | Paracétamol 500 mg (fil rouge) : prix + explication SHAP ; puis GLIVEC | « Le prix est expliqué en dirhams ; GLIVEC coûte 5 fois ses génériques. » |
| 3:00 | Fin | | |

## Médicament fil rouge (ENF-02)

Paracétamol 500 mg, comprimé, 16 unités, générique, taux 70 % (`params.yaml`, section `fil_rouge`).
Prix attendu : valeur de `service/modele_prod/fil_rouge.json`, identique sur le poste, dans Docker et
dans Kubernetes (vérifié par `scripts/preparer_demo.ps1`).

## Latences (ENF-03 : /predict < 300 ms, /explain < 2 s)

Mesurées avec le vrai modèle (forêt, version @production) : /predict ≈ 70 ms, /explain ≈ 140 ms
(poste de développement). À remesurer sur le PC de démo.

## Après la démo

Le Quick run Prefect (`budget_flaml: 10`) contourne DVC : `reports/` ne garde qu'un budget FLAML et
ne correspond plus à `dvc.lock`. Remettre les rapports suivis par Git :

```powershell
git checkout -- reports dvc.lock
```

## Si quelque chose plante

- Une étape en ligne bloque (GitHub, Prefect) : passer à la capture correspondante dans les diapositives.
- Kubernetes ne répond pas : `kubectl rollout undo deployment/prix-api`, sinon `docker run -p 8000:8000 prix-api:2.0`.
- Tout plante : lancer la vidéo de secours (hors ligne, sur le bureau du PC de démo).
