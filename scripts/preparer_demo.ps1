# T21 : preparation de la demo (a lancer AVANT la presentation, depuis la racine du depot).
# Exporte le modele @production, construit prix-api:2.0, le charge dans kind, met a jour le
# Deployment et verifie que le prix du medicament fil rouge est le meme partout (ENF-02).
#
# Usage : powershell -ExecutionPolicy Bypass -File scripts\preparer_demo.ps1
$ErrorActionPreference = "Stop"
$cluster = "prix-medicaments"   # nom du cluster kind cree au T20 (kind get clusters)
$image   = "prix-api:2.0"
$corps   = '{"dci":"PARACETAMOL","forme":"COMPRIME","statut":"G","dosage_valeur":500,"dosage_unite":"MG","nb_unites":16,"taux_remboursement":70}'

function Prix($url) {
    (Invoke-RestMethod -Method Post -Uri "$url/predict" -ContentType "application/json" -Body $corps).prix_estime_dh
}

Write-Host "1. Export du modele @production"
python -m src.exporter_modele
$attendu = (Get-Content service\modele_prod\fil_rouge.json -Raw | ConvertFrom-Json).prix_estime_dh

Write-Host "2. Image $image"
docker build --build-arg VERSION_API=2.0 -t $image .

Write-Host "3. Verification dans Docker"
docker rm -f prix-api-demo 2>$null | Out-Null
docker run -d -p 8000:8000 --name prix-api-demo $image | Out-Null
Start-Sleep -Seconds 8
$docker = Prix "http://127.0.0.1:8000"
docker rm -f prix-api-demo | Out-Null

Write-Host "4. Chargement dans kind et mise a jour sans coupure"
kind load docker-image $image --name $cluster
kubectl set image deployment/prix-api api=$image
kubectl rollout status deployment/prix-api --timeout=180s

Write-Host "5. Verification dans Kubernetes"
$pf = Start-Process kubectl -ArgumentList "port-forward service/prix-api 8080:80" -PassThru -WindowStyle Hidden
Start-Sleep -Seconds 4
$k8s = Prix "http://127.0.0.1:8080"
Stop-Process -Id $pf.Id

Write-Host ""
Write-Host "Prix fil rouge  poste : $attendu DH | Docker : $docker DH | Kubernetes : $k8s DH"
if (($docker -eq $attendu) -and ($k8s -eq $attendu)) {
    Write-Host "OK : meme prix partout (critere 8)" -ForegroundColor Green
} else {
    Write-Host "ECART : verifier les versions de scikit-learn entre le poste et l'image" -ForegroundColor Red
    exit 1
}
