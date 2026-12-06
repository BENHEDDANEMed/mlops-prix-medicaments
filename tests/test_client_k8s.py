"""Test du client de charge Kubernetes (T20)."""
from service.client import appeler


def test_appel_impossible_compte_comme_erreur():
    # Port 9 ferme : aucune reponse, le client doit compter une erreur et continuer
    assert appeler("http://127.0.0.1:9/health") is None
