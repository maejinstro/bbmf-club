$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
foreach ($clubPart in @('backend','frontend')) {
  Push-Location -LiteralPath $clubPart
  try {
    New-Item -ItemType Directory -Path tmp -Force | Out-Null
    $env:TEMP = (Resolve-Path -LiteralPath tmp).Path
    $env:TMP = $env:TEMP
    & npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw "Build $clubPart échoué." }
    if ($clubPart -eq 'backend') { & npm.cmd test } else { & npm.cmd test -- --watch=false }
    if ($LASTEXITCODE -ne 0) { throw "Tests $clubPart échoués." }
  } finally { Pop-Location }
}
& node.exe backend/scripts/verify-fixtures.mjs
if ($LASTEXITCODE -ne 0) { throw 'Fixtures invalides.' }
Write-Host 'Contrôles hors base terminés. Effectuer aussi la recette avec PostgreSQL.'
