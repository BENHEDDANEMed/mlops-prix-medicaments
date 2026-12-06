"""Tests de T21 : export du modele @production et vrai modele dans l'API."""
import json

import joblib
import pytest
from fastapi.testclient import TestClient

from src.commun import ENTREE_API, separer_X_y
from src.fictif import generer
from src.modeles import construire_modeles

CORPS = {"dci": "paracetamol", "forme": "comprime", "statut": "G", "dosage_valeur": 500,
         "dosage_unite": "mg", "nb_unites": 16, "taux_remboursement": 70}


@pytest.fixture(scope="module")
def paquet():
    X, y = separer_X_y(generer(n=300, graine=42))
    foret = construire_modeles()["foret"].fit(X, y)
    fond = X.sample(20, random_state=42).astype(object).to_dict("records")
    return {"modele": foret, "fond": fond, "version": "7", "type": "foret"}


@pytest.fixture
def dossier_modele(tmp_path, paquet):
    joblib.dump(paquet, tmp_path / "modele.joblib")
    return tmp_path


def test_sans_modele_exporte_l_api_garde_le_modele_factice(tmp_path):
    from service import modele_factice
    from service.choix_modele import charger

    assert charger(tmp_path) is modele_factice


def test_modele_reel_charge_et_predit(dossier_modele, paquet):
    from service.choix_modele import charger

    m = charger(dossier_modele)
    assert m.VERSION == "v7"
    attendu = float(paquet["modele"].predict(
        separer_X_y(generer(n=1, graine=1))[0].assign(**ENTREE_API))[0])
    assert m.predire(ENTREE_API) == pytest.approx(attendu)


def test_api_avec_le_vrai_modele(dossier_modele, monkeypatch):
    import service.main as api
    from service.choix_modele import charger

    monkeypatch.setattr(api, "modele", charger(dossier_modele))
    client = TestClient(api.app)
    assert client.get("/health").json()["version"] == "v7"
    p = client.post("/predict", json=CORPS).json()
    e = client.post("/explain", json=CORPS).json()
    assert p["prix_estime_dh"] == pytest.approx(e["prix_estime_dh"], abs=0.01)
    assert len(e["contributions"]) == 7
    total = e["prix_moyen_dh"] + sum(c["effet_dh"] for c in e["contributions"])
    assert total == pytest.approx(e["prix_estime_dh"], abs=0.05)
    inconnu = client.post("/predict", json={**CORPS, "dci": "MOLECULE_JAMAIS_VUE"})
    assert inconnu.status_code == 200 and inconnu.json()["prix_estime_dh"] > 0


def test_exporter_le_modele_de_production(tmp_path, monkeypatch):
    import src.entrainer as e
    import src.exporter_modele as x
    import src.registre as r
    from src.entrainer import entrainer
    from src.evaluer import evaluer
    from src.promouvoir import promouvoir

    for module in (e, r, x):
        monkeypatch.setattr(module, "RACINE", tmp_path)
    monkeypatch.setitem(e.PARAMS["mlflow"], "tracking_uri", f"sqlite:///{tmp_path / 'mlflow.db'}")
    entrainer(fictif=True)
    evaluer()
    assert promouvoir()
    (tmp_path / "data" / "prepared").mkdir(parents=True)
    generer(n=100, graine=42).to_csv(tmp_path / "data" / "prepared" / "train.csv", index=False)

    assert x.exporter(tmp_path / "export") == "1"
    fil_rouge = json.loads((tmp_path / "export" / "fil_rouge.json").read_text(encoding="utf-8"))
    from service.choix_modele import charger

    assert charger(tmp_path / "export").predire(ENTREE_API) == pytest.approx(
        fil_rouge["prix_estime_dh"], abs=0.01)
