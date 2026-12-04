"""Modele factice : remplace le vrai modele jusqu'a la tache T21.

Il renvoie toujours le meme prix. L'API, l'image Docker et Kubernetes
peuvent ainsi etre construits avant que le vrai modele soit pret.
"""

VERSION = "factice"
PRIX_FIXE = 50.0

# Les 7 variables d'entree du modele (format fixe dans le dossier, section 3)
VARIABLES = [
    "dci", "forme", "dosage_unite", "statut",
    "dosage_valeur", "nb_unites", "taux_remboursement",
]


def predire(medicament: dict) -> float:
    """Prix estime en dirhams (toujours le meme pour le modele factice)."""
    return PRIX_FIXE


def expliquer(medicament: dict) -> dict:
    """Explication au format de /explain : prix moyen + contributions = prix estime."""
    contributions = [
        {"variable": v, "valeur": medicament.get(v), "effet_dh": 0.0}
        for v in VARIABLES
    ]
    return {
        "prix_estime_dh": PRIX_FIXE,
        "prix_moyen_dh": PRIX_FIXE,
        "contributions": contributions,
    }