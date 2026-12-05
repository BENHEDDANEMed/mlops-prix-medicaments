# T6 – Exploration visuelle Orange

Workflow : `exploration.ows` (Orange 3.40), sur `data/prepared/complet.csv` (5 047 médicaments, sortie de T4).

File → Feature Constructor `log10(PPV)` → Distributions, Select Rows (15 formes ≥ 90 produits) → Box Plot par forme, Box Plot par statut ;
Select Columns (cible `log10_ppv`, `ppv` en méta) → Data Sampler 80/20 → Linear Regression + Random Forest → Test and Score.

| Capture | Widget |
|---|---|
| `captures/1_distribution_prix.png` | Distributions sur `log10_ppv` |
| `captures/2_prix_par_forme.png` | Box Plot `log10_ppv` par `forme` (15 formes les plus fréquentes) |
| `captures/3_princeps_generiques.png` | Box Plot `log10_ppv` par `statut` |
| `captures/4_premier_modele.png` | Test and Score |

## Constat 1 – Les prix sont très asymétriques

Médiane 66,8 DH, moyenne 305,1 DH, maximum 38 480 DH. 63,2 % des médicaments coûtent moins de 100 DH,
mais le 1 % le plus cher pèse 35,5 % de la somme des prix. D'où l'échelle log10 et une cible apprise
sur le logarithme (EF-08).

## Constat 2 – La forme sépare fortement les prix

Sur les 15 formes de plus de 90 produits (3 450 médicaments), le prix médian va de 17,0 DH (suppositoire)
à 152,6 DH (solution pour perfusion), soit un facteur 9 ; comprimé 59,0 DH, solution injectable 126,7 DH.
L'ANOVA d'Orange confirme l'effet de la forme (F = 56,8, p < 0,001).

## Constat 3 – Les génériques sont moins chers, et le premier modèle apprend quelque chose

Prix médian 58,0 DH pour les génériques (2 458) contre 81,1 DH pour les princeps (2 589).
À molécule, dosage, forme et conditionnement identiques (340 paires), le générique vaut en médiane
79 % du princeps et il est moins cher dans 87,1 % des cas.

Premier modèle sur le test (20 %, cible `log10_ppv`) : forêt aléatoire R² = 0,51 (MAE 0,27 en log10),
régression linéaire R² = 0,28 (MAE 0,36). Sans la molécule ni le dosage fin, la forme et le statut ne suffisent pas :
c'est le point de départ que T7 doit battre.
