"""Comptes utilisateurs de l'interface (T18, ajout hors dossier : « Authentification » y est hors perimetre).

Repris de prediction-prix-immobilier (api/auth.py) via Talent Match (backend/auth.py) :
inscription -> bcrypt -> table utilisateurs (SQLite) -> connexion -> jeton JWT HS256 de 60 minutes.

- Base : comptes/comptes.sqlite3 a la racine (ou COMPTES_DB), hors Git et hors image Docker.
- Cle JWT : JWT_SECRET, sinon cle aleatoire creee une fois dans comptes/.jwt-key (hors Git).
- /predict et /explain exigent un jeton seulement si AUTH_OBLIGATOIRE=1 : la CI, les tests du
  modele et le client Kubernetes (T19/T21) continuent d'appeler l'API sans compte.
"""
from __future__ import annotations

import os
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Annotated

import bcrypt
import jwt
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field, field_validator

RACINE = Path(__file__).resolve().parents[1]
ALGORITHME = "HS256"
DUREE_JETON_MINUTES = 60
MOTIF_EMAIL = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"

router = APIRouter(prefix="/auth", tags=["comptes"])


# ---------------------------------------------------------------------
# 1. Base SQLite
# ---------------------------------------------------------------------
def chemin_base() -> Path:
    return Path(os.getenv("COMPTES_DB", RACINE / "comptes" / "comptes.sqlite3"))


@contextmanager
def connexion_base():
    chemin = chemin_base()
    chemin.parent.mkdir(parents=True, exist_ok=True)
    bdd = sqlite3.connect(chemin)
    bdd.row_factory = sqlite3.Row
    try:
        bdd.execute("""CREATE TABLE IF NOT EXISTS utilisateurs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nom TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            mot_de_passe_hash TEXT NOT NULL,
            cree_le TEXT NOT NULL DEFAULT (datetime('now')))""")
        yield bdd
    finally:
        bdd.close()


def get_bdd():
    with connexion_base() as bdd:
        yield bdd


def cle_signature() -> str:
    if os.getenv("JWT_SECRET"):
        return os.environ["JWT_SECRET"]
    chemin = chemin_base().with_name(".jwt-key")
    chemin.parent.mkdir(parents=True, exist_ok=True)
    try:
        with chemin.open("x", encoding="utf-8") as f:
            f.write(secrets.token_urlsafe(48))
    except FileExistsError:
        pass
    return chemin.read_text(encoding="utf-8").strip()


# ---------------------------------------------------------------------
# 2. Mots de passe et jetons
# ---------------------------------------------------------------------
def hacher_mot_de_passe(mot_de_passe: str) -> str:
    """Hachage bcrypt avec sel aleatoire (les mots de passe de plus de 72 octets sont refuses avant)."""
    return bcrypt.hashpw(mot_de_passe.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verifier_mot_de_passe(mot_de_passe: str, hachage: str) -> bool:
    octets = mot_de_passe.encode("utf-8")
    return len(octets) <= 72 and bcrypt.checkpw(octets, hachage.encode("utf-8"))


def creer_jeton(utilisateur_id: int) -> str:
    maintenant = datetime.now(UTC)
    contenu = {"sub": str(utilisateur_id), "iat": maintenant,
               "exp": maintenant + timedelta(minutes=DUREE_JETON_MINUTES)}
    return jwt.encode(contenu, cle_signature(), algorithm=ALGORITHME)


schema_bearer = HTTPBearer(auto_error=False)


def utilisateur_courant(
    identifiants: Annotated[HTTPAuthorizationCredentials | None, Depends(schema_bearer)],
    bdd: Annotated[sqlite3.Connection, Depends(get_bdd)],
) -> dict:
    """Verifie le jeton (signature, expiration, algorithme impose) et renvoie l'utilisateur, sinon 401."""
    erreur = HTTPException(status.HTTP_401_UNAUTHORIZED,
                           detail="Session absente ou expirée. Veuillez vous reconnecter.",
                           headers={"WWW-Authenticate": "Bearer"})
    if identifiants is None:
        raise erreur
    try:
        contenu = jwt.decode(identifiants.credentials, cle_signature(), algorithms=[ALGORITHME],
                             options={"require": ["sub", "iat", "exp"]})
        utilisateur_id = int(contenu["sub"])
    except (jwt.InvalidTokenError, KeyError, ValueError):
        raise erreur from None
    ligne = bdd.execute("SELECT id, nom, email, cree_le FROM utilisateurs WHERE id = ?",
                        (utilisateur_id,)).fetchone()
    if ligne is None:
        raise erreur
    return dict(ligne)


def auth_obligatoire() -> bool:
    return os.getenv("AUTH_OBLIGATOIRE", "0") == "1"


def exiger_compte(
    identifiants: Annotated[HTTPAuthorizationCredentials | None, Depends(schema_bearer)],
) -> None:
    """Protege /predict et /explain quand AUTH_OBLIGATOIRE=1 (demo) ; sans effet sinon."""
    if not auth_obligatoire():
        return
    with connexion_base() as bdd:
        utilisateur_courant(identifiants, bdd)


# ---------------------------------------------------------------------
# 3. Routes
# ---------------------------------------------------------------------
class Connexion(BaseModel):
    email: str = Field(max_length=254)
    mot_de_passe: str = Field(min_length=1, max_length=72)


class Inscription(Connexion):
    nom: str = Field(min_length=2, max_length=50)
    email: str = Field(max_length=254, pattern=MOTIF_EMAIL)
    mot_de_passe: str = Field(min_length=8, max_length=72)

    @field_validator("nom", "email", mode="before")
    @classmethod
    def sans_espaces(cls, valeur):
        return valeur.strip() if isinstance(valeur, str) else valeur

    @field_validator("mot_de_passe")
    @classmethod
    def limite_bcrypt(cls, valeur):
        if len(valeur.encode("utf-8")) > 72:
            raise ValueError("Mot de passe trop long : 72 octets maximum.")
        return valeur


@router.post("/inscription", status_code=status.HTTP_201_CREATED)
def inscription(donnees: Inscription, bdd: Annotated[sqlite3.Connection, Depends(get_bdd)]):
    try:
        ligne = bdd.execute(
            "INSERT INTO utilisateurs (nom, email, mot_de_passe_hash) VALUES (?, ?, ?) "
            "RETURNING id, nom, email, cree_le",
            (donnees.nom, donnees.email.lower(), hacher_mot_de_passe(donnees.mot_de_passe)),
        ).fetchone()
        bdd.commit()
    except sqlite3.IntegrityError:
        raise HTTPException(status.HTTP_409_CONFLICT, detail="Un compte existe déjà avec cet email.") from None
    return dict(ligne)


@router.post("/connexion")
def connexion(donnees: Connexion, bdd: Annotated[sqlite3.Connection, Depends(get_bdd)]):
    ligne = bdd.execute("SELECT id, nom, email, mot_de_passe_hash FROM utilisateurs WHERE email = ?",
                        (donnees.email.strip().lower(),)).fetchone()
    # Meme message si l'email est inconnu ou le mot de passe faux : on ne revele pas les comptes.
    if ligne is None or not verifier_mot_de_passe(donnees.mot_de_passe, ligne["mot_de_passe_hash"]):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Email ou mot de passe incorrect.",
                            headers={"WWW-Authenticate": "Bearer"})
    return {"access_token": creer_jeton(ligne["id"]), "token_type": "bearer",
            "utilisateur": {"id": ligne["id"], "nom": ligne["nom"], "email": ligne["email"]}}


@router.get("/moi")
def moi(utilisateur: Annotated[dict, Depends(utilisateur_courant)]):
    return utilisateur
