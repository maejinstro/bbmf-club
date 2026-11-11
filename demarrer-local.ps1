$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
New-Item -ItemType Directory -Path local -Force | Out-Null
$clubNode = (Get-Command node.exe).Source
foreach ($clubPort in @(3100,4200)) {
  if (Get-NetTCPConnection -State Listen -LocalPort $clubPort -ErrorAction SilentlyContinue) { throw "Le port $clubPort est occupé. Aucun processus existant ne sera arrêté." }
}
$clubApi = Start-Process -FilePath $clubNode -ArgumentList 'dist/main.js' -WorkingDirectory (Join-Path $PSScriptRoot 'backend') -WindowStyle Hidden -RedirectStandardOutput (Join-Path $PSScriptRoot 'local/backend.log') -RedirectStandardError (Join-Path $PSScriptRoot 'local/backend-errors.log') -PassThru
$clubWeb = Start-Process -FilePath $clubNode -ArgumentList 'node_modules/@angular/cli/bin/ng.js','serve','--host','127.0.0.1','--port','4200' -WorkingDirectory (Join-Path $PSScriptRoot 'frontend') -WindowStyle Hidden -RedirectStandardOutput (Join-Path $PSScriptRoot 'local/frontend.log') -RedirectStandardError (Join-Path $PSScriptRoot 'local/frontend-errors.log') -PassThru
@{ backend=$clubApi.Id; frontend=$clubWeb.Id } | ConvertTo-Json | Set-Content -LiteralPath local/processus.json
Write-Host 'Serveurs lancés. Interface : http://localhost:4200 ; Swagger : http://localhost:3100/api'
Write-Host 'Consulter local/ pour les journaux. La disponibilité effective doit être vérifiée dans le navigateur.'
