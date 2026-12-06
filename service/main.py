"""API de prediction du prix des medicaments (T17)."""
import os
import socket
from typing import Literal

from fastapi import Depends, FastAPI
from pydantic import BaseModel, Field

from service.auth import exiger_compte
from service.auth import router as router_comptes  # T18 : comptes de l'interface
from service.choix_modele import (
    modele,  # vrai modele @production si exporte, sinon factice
)

app = FastAPI(title="API prix des medicaments", version="0.1")
app.include_router(router_comptes)

# Version de l'image, donnee au build (docker build --build-arg VERSION_API=2.0).
# Le client Kubernetes (service/client.py) l'affiche pendant une mise a jour.
VERSION_API = os.getenv("VERSION_API", "dev")


class Medicament(BaseModel):
    """Caracteristiques d'un medicament envoyees a l'API."""

    dci: str = Field(min_length=1)
    forme: str = Field(min_length=1)
    statut: Literal["P", "G"]
    dosage_valeur: float | None = Field(default=None, ge=0)
    dosage_unite: str | None = None
    nb_unites: float | None = Field(default=None, ge=0)
    taux_remboursement: float | None = Field(default=None, ge=0, le=100)

    model_config = {"str_strip_whitespace": True, "json_schema_extra": {"example": {
        "dci": "PARACETAMOL", "forme": "COMPRIME", "statut": "G",
        "dosage_valeur": 500, "dosage_unite": "MG",
        "nb_unites": 16, "taux_remboursement": 70,
    }}}


def normaliser(medicament: Medicament) -> dict:
    """Textes en majuscules et sans espaces autour, comme dans les donnees."""
    donnees = medicament.model_dump()
    for cle in ("dci", "forme", "dosage_unite"):
        if donnees[cle] is not None:
            donnees[cle] = donnees[cle].strip().upper()
    return donnees


@app.get("/health")
def health() -> dict:
    return {"statut": "ok", "modele": "prix-medicaments", "version": modele.VERSION,
            "version_api": VERSION_API, "pod": socket.gethostname()}


@app.post("/predict", dependencies=[Depends(exiger_compte)])
def predict(medicament: Medicament) -> dict:
    prix = modele.predire(normaliser(medicament))
    return {"prix_estime_dh": round(prix, 2), "version": modele.VERSION}


@app.post("/explain", dependencies=[Depends(exiger_compte)])
def explain(medicament: Medicament) -> dict:
    resultat = modele.expliquer(normaliser(medicament))
    resultat["version"] = modele.VERSION
    return resultat