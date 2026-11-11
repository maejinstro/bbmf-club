param([switch]$TesterRestauration)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if (-not (Test-Path -LiteralPath '.env.production')) { throw 'Configurer .env.production sur le serveur.' }
New-Item -ItemType Directory -Path backups -Force | Out-Null
$clubStamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$clubBackup = Join-Path $PSScriptRoot "backups/club_$clubStamp.dump"
$clubCompose = @('compose','--env-file','.env.production','-f','compose.production.yaml')
& docker.exe @clubCompose exec -T postgres pg_dump -U club -d club_prod --format=custom --no-owner --no-acl --file=/tmp/club-backup.dump
if ($LASTEXITCODE -ne 0) { throw 'Sauvegarde PostgreSQL échouée.' }
# docker cp preserves binary data, unlike > redirection in Windows PowerShell 5.1.
& docker.exe @clubCompose cp 'postgres:/tmp/club-backup.dump' $clubBackup
if ($LASTEXITCODE -ne 0) { throw 'Copie de la sauvegarde échouée.' }
if ($TesterRestauration) {
  $clubRestoreDb = "club_restore_$clubStamp"
  & docker.exe @clubCompose exec -T postgres createdb -U postgres --owner=club $clubRestoreDb
  if ($LASTEXITCODE -ne 0) { throw 'Création de la base de contrôle échouée.' }
  & docker.exe @clubCompose exec -T postgres pg_restore -U postgres --role=club --dbname=$clubRestoreDb --exit-on-error --no-owner --no-acl /tmp/club-backup.dump
  if ($LASTEXITCODE -ne 0) { throw 'Restauration de contrôle échouée.' }
  & docker.exe @clubCompose exec -T postgres psql -U postgres -d $clubRestoreDb -v ON_ERROR_STOP=1 -c 'SELECT COUNT(*) AS comptes_restaures FROM users; SELECT COUNT(*) AS migrations_restaures FROM migrations;'
  if ($LASTEXITCODE -ne 0) { throw 'Contrôle de la base restaurée échoué.' }
  Write-Host "Archive restaurée dans $clubRestoreDb. Cette base de contrôle est conservée."
}
Write-Host "Sauvegarde créée : $clubBackup. Conserver aussi une copie hors du serveur."
