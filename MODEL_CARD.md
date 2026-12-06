# Model Card – prix-medicaments

Publiée sur la version `@production` du registre MLflow par `python -m src.publier_card`
(description de la version, artefact du run, tags `model_card` et `commit`).

## Modèle
- Registre MLflow : `prix-medicaments`, version 1, alias `@production`. Choisie par `src.evaluer`
  (meilleure MAE), promue par `src.promouvoir` car elle respecte la règle de qualité.
- Famille : forêt aléatoire (300 arbres, `min_samples_leaf` 2) sur log(PPV) ; variables catégorielles
  encodées par la cible (log-prix moyen de chaque molécule, calculé en validation croisée).
- Autres modèles comparés : référence naïve (médiane du PPV par molécule et forme), Ridge (alpha 1,0)
  sur log(PPV), FLAML (budgets 10, 30, 60, 120 s). Hyperparamètres dans `params.yaml`.

## Usage prévu
Estimer le prix public de vente (PPV, en dirhams) d'un médicament du référentiel CNOPS à partir de
sa molécule, sa forme, son dosage, son conditionnement, son statut (princeps ou générique) et son taux
de remboursement ; expliquer cette estimation (SHAP en DH) et repérer les prix anormaux.
Public : démonstration du projet, analyse des écarts de prix.

## Usages exclus
- Fixer, négocier ou contester un prix réglementé : le modèle n'est pas une décision tarifaire.
- Conseil médical ou choix d'un traitement.
- Médicaments hors référentiel CNOPS ou autres pays ; prix hôpital et base de remboursement
  (variables interdites, dérivées du PPV).
- Signaler un prix comme fraude : un prix « anormal » est un cas à vérifier par un humain.

## Données
- Référentiel des médicaments CNOPS (data.gov.ma, licence ODbL), importé par DVC (`data/raw/ref-des-medicaments.xlsx.dvc`,
  md5 `68a57c72d5eeb4c5256fba3322393d32`).
- Après préparation (T4) : 5 047 médicaments, 2 589 princeps et 2 458 génériques ; PPV de 5,10 à 38 480 DH,
  médiane 66,8 DH.
- Découpage apprentissage / test 80 / 20, graine 42. Version des données tracée dans chaque run
  (tag `version_donnees`).

## Performances (test, 1 010 médicaments, exécution du 6 décembre)
| Modèle | MAE (DH) | RMSE (DH) | R² | R² log | MAPE |
|---|---|---|---|---|---|
| **Forêt (v1 @production)** | **192,46** | **786,0** | **0,466** | **0,731** | **52,2 %** |
| FLAML 120 s (xgboost) | 194,41 | 1 003,8 | 0,129 | 0,760 | 41,3 % |
| Ridge | 215,35 | 882,4 | 0,327 | 0,687 | 59,6 % |
| Référence (médiane molécule × forme) | 220,32 | 873,3 | 0,340 | 0,580 | 67,1 % |

Règle de qualité (`params.yaml`, utilisée par Prefect et la CI) : R² sur log(PPV) ≥ 0,6 et MAE en DH
inférieure à la référence. Le R² est mesuré sur le log car le PPV va de 5 à 38 480 DH : en dirhams,
quelques médicaments très chers dominent le score. La forêt respecte la règle (0,731 ; 192,46 < 220,32 DH).

## Explicabilité
- Globale (SHAP, effet moyen absolu en DH) : molécule 725,9 ; statut 69,3 ; dosage 68,1 ;
  nombre d'unités 58,5 ; forme 29,3 ; unité de dosage 18,4 ; taux de remboursement 3,3.
  Importance par permutation (hausse de MAE) : molécule 187,4 DH, forme 29,3 DH, nombre d'unités 14,9 DH.
- Locale (fil rouge, paracétamol 500 mg, 16 comprimés, générique) : estimé 12,90 DH contre 844,66 DH
  pour un médicament moyen ; la molécule baisse le prix de 701,27 DH, le statut générique de 88,00 DH,
  le nombre d'unités de 86,33 DH.
- LIME sur 5 graines : contributions stables pour la molécule et le statut ; instables pour les autres
  variables. La phrase du fil rouge n'utilise que les contributions stables.
- Explications calculées sur la version `@production` (`python -m src.expliquer`).

## Limites
- Le PPV est très asymétrique : quelques médicaments très chers (jusqu'à 38 480 DH) dominent la MAE,
  la RMSE et le R² en dirhams ; l'erreur relative (MAPE) est plus parlante pour un médicament courant.
- Une molécule absente de l'apprentissage retombe sur les autres variables ; l'estimation est alors moins fiable.
- SHAP décrit le comportement du modèle, pas une cause économique du prix.
- Données de 2014 : les prix actuels peuvent avoir changé.

## Surveillance
- À chaque réentraînement (workflow Prefect, chaque lundi) : MAE, R² sur le log et MAPE comparés à la règle de qualité ;
  promotion seulement si elle est respectée, sinon `@production` reste inchangée.
- Retour arrière possible vers `@precedente` (`python -m src.retour_arriere`).
- Suivre la part de prix anormaux signalés (`reports/prix_anormaux.csv`) et la stabilité LIME.
- Republier cette carte (`python -m src.publier_card`) après chaque changement de `@production`.

## Traçabilité (ENF-05)
Pour la version `@production` : commit Git (tag `commit`), version des données (tag `version_donnees` du run),
paramètres et métriques (run MLflow et `reports/metrics.json`), Model Card (description, artefact, tag `model_card`).
Auteure : Zineb BAQLOUL – 6 décembre 2026. Prochaine revue : à chaque changement de `@production`.
