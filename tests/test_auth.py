"""Comptes de l'interface (T18) : inscription, connexion, jeton, protection optionnelle de /predict."""
from datetime import UTC, datetime, timedelta

import jwt
import pytest
from fastapi.testclient import TestClient

from service import auth
from service.main import app

COMPTE = {"nom": "Zineb", "email": "zineb@example.test", "mot_de_passe": "Demo-passphrase-42"}
MEDICAMENT = {"dci": "PARACETAMOL", "forme": "COMPRIME", "statut": "G"}


@pytest.fixture
def client(tmp_path, monkeypatch):
    # Base et cle temporaires : jamais la base locale de demo.
    monkeypatch.setenv("COMPTES_DB", str(tmp_path / "comptes.sqlite3"))
    monkeypatch.delenv("JWT_SECRET", raising=False)
    monkeypatch.delenv("AUTH_OBLIGATOIRE", raising=False)
    return TestClient(app)


def inscrire(client, compte=COMPTE):
    r = client.post("/auth/inscription", json=compte)
    assert r.status_code == 201
    assert "mot_de_passe_hash" not in r.json()
    jeton = client.post("/auth/connexion", json=compte).json()["access_token"]
    return r.json(), {"Authorization": f"Bearer {jeton}"}


def test_inscription_connexion_et_doublon(client):
    _, entetes = inscrire(client)
    assert client.get("/auth/moi", headers=entetes).json()["email"] == COMPTE["email"]
    doublon = {**COMPTE, "email": "ZINEB@example.test"}
    assert client.post("/auth/inscription", json=doublon).status_code == 409
    for email in [COMPTE["email"], "inconnu@example.test"]:
        r = client.post("/auth/connexion", json={"email": email, "mot_de_passe": "faux"})
        assert r.status_code == 401
        assert r.json()["detail"] == "Email ou mot de passe incorrect."
    with auth.connexion_base() as bdd:
        hachage = bdd.execute("SELECT mot_de_passe_hash FROM utilisateurs").fetchone()[0]
    assert hachage.startswith("$2b$") and "Demo-passphrase" not in hachage


def test_jetons_invalides_et_limites_mot_de_passe(client):
    utilisateur, _ = inscrire(client)
    expire = jwt.encode({"sub": str(utilisateur["id"]), "iat": datetime.now(UTC) - timedelta(hours=2),
                         "exp": datetime.now(UTC) - timedelta(seconds=1)}, auth.cle_signature(), algorithm="HS256")
    for jeton in ["mauvais-jeton", expire]:
        assert client.get("/auth/moi", headers={"Authorization": f"Bearer {jeton}"}).status_code == 401
    assert client.get("/auth/moi").status_code == 401
    for mdp in ["court", "é" * 40]:
        assert client.post("/auth/inscription", json={**COMPTE, "email": "x@example.test", "mot_de_passe": mdp}).status_code == 422


def test_predict_libre_par_defaut_protege_si_demande(client, monkeypatch):
    # Par defaut (CI, Kubernetes) : l'API reste appelable sans compte.
    assert client.post("/predict", json=MEDICAMENT).status_code == 200
    _, entetes = inscrire(client)
    monkeypatch.setenv("AUTH_OBLIGATOIRE", "1")
    assert client.post("/predict", json=MEDICAMENT).status_code == 401
    assert client.post("/explain", json=MEDICAMENT).status_code == 401
    assert client.post("/predict", json=MEDICAMENT, headers=entetes).status_code == 200
    assert client.get("/health").status_code == 200
