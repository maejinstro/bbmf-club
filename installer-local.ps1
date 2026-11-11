$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if (-not (Test-Path -LiteralPath 'backend/.env')) { throw 'Configurer backend/.env à partir de backend/.env.example avant installation.' }
& node.exe create-database.mjs
if ($LASTEXITCODE -ne 0) {
  Write-Host 'La création requiert un compte PostgreSQL autorisé. Aucun mot de passe ne sera affiché.'
  $env:CLUB_DB_ADMIN_USER = Read-Host 'Compte PostgreSQL de création (par exemple postgres)'
  $clubSecurePassword = Read-Host 'Mot de passe PostgreSQL' -AsSecureString
  $clubCredential = [System.Management.Automation.PSCredential]::new($env:CLUB_DB_ADMIN_USER, $clubSecurePassword)
  try {
    $env:CLUB_DB_ADMIN_PASSWORD = $clubCredential.GetNetworkCredential().Password
    & node.exe create-database.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Création de la base refusée. Vérifier PostgreSQL et les droits du compte.' }
  } finally {
    Remove-Item Env:CLUB_DB_ADMIN_PASSWORD -ErrorAction SilentlyContinue
    Remove-Item Env:CLUB_DB_ADMIN_USER -ErrorAction SilentlyContinue
    $clubCredential = $null
  }
}
Push-Location -LiteralPath backend
try {
  & npm.cmd run build
  if ($LASTEXITCODE -ne 0) { throw 'Compilation backend échouée.' }
  & npm.cmd run migration:run
  if ($LASTEXITCODE -ne 0) { throw 'Migration échouée.' }
  & node.exe scripts/seed-local.mjs
  if ($LASTEXITCODE -ne 0) { throw 'Génération arrêtée : la base doit être vide, aucune donnée existante ne sera remplacée.' }
} finally { Pop-Location }
Write-Host 'Installation terminée. Comptes dans local/comptes-demo.txt. Lancer demarrer-local.ps1.'
