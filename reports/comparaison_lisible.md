# Comparaison au modele lisible (T14)

| Modele | MAE (DH) | R2 | Lisibilite |
|---|---|---|---|
| Foret aleatoire | 192.46 | 0.466 | Faible : 300 arbres, besoin de SHAP |
| Ridge (lineaire) | 215.35 | 0.327 | Forte : un coefficient par variable |

Ecart de MAE (Ridge - foret) : +22.89 DH.

## Lecture des coefficients du Ridge
Le modele apprend le log du prix : un coefficient c multiplie le prix par exp(c).

| Variable (apres encodage) | Coefficient | Effet sur le prix |
|---|---|---|
| dci_EPTACOG ALPHA ACTIVE ( R FVII) | +4.115 | x 61.23 |
| dci_SUNITINIB | +3.666 | x 39.09 |
| dci_LANREOTIDE | +3.403 | x 30.06 |
| dci_ELTROMBOPAG | +3.267 | x 26.24 |
| dci_PAZOPANIB | +2.894 | x 18.06 |
| dci_INTERFERON BETA-1A | +2.886 | x 17.93 |
| dci_IMATINIB | +2.848 | x 17.25 |
| dci_CARBOPLATINE | +2.518 | x 12.40 |

Pour les variables numeriques (dosage, nb d'unites, taux), le coefficient porte sur log(1 + valeur) : doubler la valeur multiplie environ le prix par 2^c.
