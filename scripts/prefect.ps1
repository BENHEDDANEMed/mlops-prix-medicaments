# T16 : lancer Prefect pour le projet (comme demarrer.ps1 au TP6).
# A lancer depuis la racine du depot, chaque role dans son propre terminal :
#   powershell -ExecutionPolicy Bypass -File scripts\prefect.ps1 serveur   # 1. serveur + interface http://127.0.0.1:4200
#   powershell -ExecutionPolicy Bypass -File scripts\prefect.ps1 pool      # 2. cree pool-projet et deploie (prefect.yaml)
#   powershell -ExecutionPolicy Bypass -File scripts\prefect.ps1 worker    # 3. execute les runs du pool
#   powershell -ExecutionPolicy Bypass -File scripts\prefect.ps1 quick     # 4. Quick run (budget FLAML 10 s)
param(
    [ValidateSet('serveur', 'pool', 'worker', 'quick')]
    [string]$Role = 'quick'
)
$ErrorActionPreference = 'Stop'
$racine = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $racine
$env:PREFECT_HOME = Join-Path $racine '.prefect'          # base Prefect du projet, hors Git
$env:PREFECT_API_URL = 'http://127.0.0.1:4200/api'
$env:PREFECT_SERVER_ANALYTICS_ENABLED = 'false'
$env:PYTHONIOENCODING = 'utf-8'
$python = Join-Path $racine '.venv\Scripts\python.exe'

switch ($Role) {
    'serveur' { & $python -m prefect server start --host 127.0.0.1 }
    'pool' {
        & $python -m prefect work-pool inspect pool-projet *> $null
        if ($LASTEXITCODE -ne 0) {
            & $python -m prefect work-pool create pool-projet --type process
            if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        }
        & $python -m prefect deploy --all --no-prompt
    }
    'worker' { & $python -m prefect worker start --pool pool-projet --limit 1 }
    'quick'  { & $python -m prefect deployment run "reentrainement-prix-medicaments/hebdomadaire" --param budget_flaml=10 }
}
exit $LASTEXITCODE
