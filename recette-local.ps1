$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$clubBackendPath = Join-Path $PSScriptRoot 'backend'
$clubLocalPath = Join-Path $PSScriptRoot 'local'
New-Item -ItemType Directory -Path $clubLocalPath -Force | Out-Null

function Test-ClubApiReady {
  try {
    $clubResponse = Invoke-WebRequest -Uri 'http://127.0.0.1:3100/auth/me' -UseBasicParsing -TimeoutSec 2
    return $false
  } catch {
    if ($_.Exception.Response) { return ([int]$_.Exception.Response.StatusCode -eq 401) }
    return $false
  }
}

if (-not (Test-ClubApiReady)) {
  Write-Host 'Compilation du backend avant démarrage...'
  Push-Location -LiteralPath $clubBackendPath
  try {
    & npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw 'Compilation échouée. La recette ne démarre pas.' }
  } finally { Pop-Location }

  $clubNodePath = (Get-Command node.exe).Source
  $clubOutLog = Join-Path $clubLocalPath 'recette-backend.log'
  $clubErrLog = Join-Path $clubLocalPath 'recette-backend-errors.log'
  $clubApiProcess = Start-Process -FilePath $clubNodePath -ArgumentList 'dist/main.js' -WorkingDirectory $clubBackendPath -WindowStyle Hidden -RedirectStandardOutput $clubOutLog -RedirectStandardError $clubErrLog -PassThru
  $clubApiReady = $false
  for ($clubAttempt = 0; $clubAttempt -lt 15; $clubAttempt++) {
    if (Test-ClubApiReady) { $clubApiReady = $true; break }
    $clubApiProcess.Refresh()
    if ($clubApiProcess.HasExited) { break }
    Start-Sleep -Seconds 1
  }
  if (-not $clubApiReady) {
    Write-Host 'Le backend ne répond pas. Dernières lignes de démarrage :'
    Get-Content -LiteralPath $clubOutLog -Tail 12 -ErrorAction SilentlyContinue
    Get-Content -LiteralPath $clubErrLog -Tail 25 -ErrorAction SilentlyContinue
    throw 'Démarrage non confirmé ; aucun test de recette lancé.'
  }
  @{ backend=$clubApiProcess.Id; startedAt=(Get-Date).ToString('o') } | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $clubLocalPath 'recette-processus.json') -Encoding UTF8
}

Write-Host 'API disponible. Lancement de la recette sur les données fictives...'
Push-Location -LiteralPath $clubBackendPath
try {
  & node.exe scripts/recette-local.mjs
  if ($LASTEXITCODE -ne 0) { throw 'Recette non validée. Consulter le message ci-dessus et local/recette-api.json.' }
} finally { Pop-Location }
Write-Host 'Recette validée. Le backend reste disponible sur http://localhost:3100.'
