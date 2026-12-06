"""Client de charge pour la demo Kubernetes (T20), comme au TP8.

Lance dans le cluster, il appelle le Service prix-api en continu :
    kubectl run client --rm -i --restart=Never --image=prix-api:1.0 -- python service/client.py 40

Toutes les 2 s, il affiche les versions qui repondent, le nombre de pods et les erreurs.
"""
from __future__ import annotations

import json
import sys
import time
import urllib.request
from collections import Counter

URL = "http://prix-api/health"


def appeler(url: str = URL) -> dict | None:
    """Reponse de /health, ou None si l'appel echoue (erreur reseau ou HTTP)."""
    try:
        with urllib.request.urlopen(url, timeout=2) as reponse:
            return json.load(reponse)
    except (OSError, ValueError):
        return None


def main(duree: float) -> int:
    fin = time.time() + duree
    par_pod: Counter[str] = Counter()
    total_erreurs = 0
    while time.time() < fin:
        versions: Counter[str] = Counter()
        pods: set[str] = set()
        erreurs = 0
        fenetre = min(time.time() + 2, fin)
        while time.time() < fenetre:
            r = appeler()
            if r is None:
                erreurs += 1
            else:
                versions[f"v{r['version_api']}"] += 1
                pods.add(r["pod"])
                par_pod[r["pod"]] += 1
            time.sleep(0.05)
        total_erreurs += erreurs
        print(f"{time.strftime('%H:%M:%S')} {dict(versions)} pods: {len(pods)} erreurs: {erreurs}",
              flush=True)
    print(f"reponses par pod : {dict(par_pod)}")
    print(f"total : {sum(par_pod.values())} reponses, {total_erreurs} erreurs")
    return 0


if __name__ == "__main__":
    sys.exit(main(float(sys.argv[1]) if len(sys.argv) > 1 else 10))
