$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$clubRequiredNode = (Get-Content -LiteralPath '.node-version' -Raw).Trim()
$clubActualNode = (& node.exe --version).Trim()
if ($LASTEXITCODE -ne 0 -or $clubActualNode -ne "v$clubRequiredNode") {
  throw "Node.js $clubRequiredNode requis ; version effective : $clubActualNode. Installer la version requise puis rouvrir le terminal."
}
Write-Host "Verification avec Node.js $clubActualNode"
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
    if ($clubPart -eq 'frontend') {
      & npm.cmd run build:mobile
      if ($LASTEXITCODE -ne 0) { throw 'Build mobile echoue.' }
    }
  } finally { Pop-Location }
}
& node.exe backend/scripts/verify-fixtures.mjs
if ($LASTEXITCODE -ne 0) { throw 'Fixtures invalides.' }
Write-Host 'Contrôles hors base terminés. Effectuer aussi la recette avec PostgreSQL.'
