"""Tests de T10 : la porte qualite accepte ou refuse le candidat de metrics.json."""
from src.commun import PARAMS
from src.verifier_qualite import verifier

# Meme format que reports/metrics.json (src.evaluer), chiffres du 6 decembre
METRIQUES = {
    "meilleur": "foret",
    "candidat": {"mae": 192.46, "r2": 0.466, "r2_log": 0.731},
    "reference": {"mae": 220.32, "r2": 0.340, "r2_log": 0.580},
}


def test_candidat_correct_accepte():
    assert verifier(METRIQUES) is True


def test_seuil_trop_strict_refuse(monkeypatch):
    monkeypatch.setitem(PARAMS["qualite"], "r2_min", 0.99)
    assert verifier(METRIQUES) is False


def test_moins_bon_que_la_reference_refuse():
    pire = {**METRIQUES, "candidat": {"mae": 250.0, "r2": 0.5, "r2_log": 0.8}}
    assert verifier(pire) is False


def test_resume_ecrit_pour_github(tmp_path, monkeypatch):
    resume = tmp_path / "resume.md"
    monkeypatch.setenv("GITHUB_STEP_SUMMARY", str(resume))
    verifier(METRIQUES)
    texte = resume.read_text(encoding="utf-8")
    assert "Porte qualite" in texte and "accepte" in texte
