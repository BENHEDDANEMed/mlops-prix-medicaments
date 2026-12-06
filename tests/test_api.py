"""Tests de l'API (T17) : routes, format et entrees invalides."""
from fastapi.testclient import TestClient

from service.main import app

client = TestClient(app)

CORPS = {
    "dci": "paracetamol",
    "forme": "comprime",
    "statut": "G",
    "dosage_valeur": 500,
    "dosage_unite": "mg",
    "nb_unites": 16,
    "taux_remboursement": 70,
}


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["statut"] == "ok"


def test_predict_rend_un_prix_positif():
    r = client.post("/predict", json=CORPS)
    assert r.status_code == 200
    assert r.json()["prix_estime_dh"] > 0


def test_explain_une_contribution_par_variable():
    r = client.post("/explain", json=CORPS).json()
    assert len(r["contributions"]) == 7
    total = r["prix_moyen_dh"] + sum(c["effet_dh"] for c in r["contributions"])
    assert abs(total - r["prix_estime_dh"]) < 0.05


def test_molecule_inconnue_ne_plante_pas():
    corps = {**CORPS, "dci": "MOLECULE_JAMAIS_VUE"}
    assert client.post("/predict", json=corps).status_code == 200
    assert client.post("/explain", json=corps).status_code == 200


def test_statut_invalide_refuse():
    assert client.post("/predict", json={**CORPS, "statut": "X"}).status_code == 422


def test_taux_hors_limites_refuse():
    assert client.post("/predict", json={**CORPS, "taux_remboursement": 150}).status_code == 422


def test_dci_que_des_espaces_refusee():
    r = client.post("/predict", json={**CORPS, "dci": "   "})
    assert r.status_code == 422


def test_health_donne_version_et_pod():
    r = client.get("/health").json()
    assert r["version_api"]
    assert r["pod"]
