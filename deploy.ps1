# Regera o Dockerfile, envia para o app "hermes" no Coolify e faz o deploy (espera terminar).
# Token lido de %USERPROFILE%\.coolify-hermes.env (COOLIFY_URL, COOLIFY_TOKEN).
$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$app = "dbl5ge1qehlez8acna2tiymv"
$cfg = @{}
Get-Content "$env:USERPROFILE\.coolify-hermes.env" | ForEach-Object { if ($_ -match '^([^=]+)=(.*)$') { $cfg[$matches[1]] = $matches[2] } }
$h = @{ Authorization = "Bearer $($cfg.COOLIFY_TOKEN)"; Accept = "application/json" }
$api = "$($cfg.COOLIFY_URL)/api/v1"
function Call($m, $p, $b) {
  $args2 = @{ UseBasicParsing = $true; Method = $m; Uri = "$api$p"; Headers = $h }
  if ($b) { $args2.ContentType = "application/json; charset=utf-8"; $args2.Body = [Text.Encoding]::UTF8.GetBytes(($b | ConvertTo-Json -Compress)) }
  (Invoke-WebRequest @args2).Content | ConvertFrom-Json
}
& (Join-Path $root "build-dockerfile.ps1")
# pacote extra (painel + notas): arquivo montado do Coolify. A API nao atualiza conteudo, entao remove e recria.
$mp = "/opt/criativos-extra/pacote.b64"
$extra = [IO.File]::ReadAllText((Join-Path $root "pacote-extra.b64"))
$st = Call GET "/applications/$app/storages"
foreach ($fs in @($st.file_storages | Where-Object { $_.mount_path -eq $mp })) { $null = Call DELETE "/applications/$app/storages/$($fs.uuid)" }
$null = Call POST "/applications/$app/storages" @{ type = "file"; mount_path = $mp; content = $extra }
"pacote extra enviado ({0:N0} KB)" -f ($extra.Length / 1KB)
$df = [IO.File]::ReadAllText((Join-Path $root "Dockerfile"))
$null = Call PATCH "/applications/$app" @{ dockerfile = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($df)) }
$saved = (Call GET "/applications/$app").dockerfile
if (-not $saved.StartsWith("# Hermes Criativos")) { throw "Dockerfile salvo em formato inesperado: $($saved.Substring(0,40))" }
$dep = (Call POST "/deploy" @{ uuid = $app; force = $false }).deployments[0].deployment_uuid
"deploy: $dep"
do { Start-Sleep 15; $d = Call GET "/deployments/$dep" } while ($d.status -notin "finished", "failed", "cancelled-by-user", "cancelled")
$log = ($d.logs | ConvertFrom-Json) | ForEach-Object { $_.output }
$log | Set-Content -Encoding utf8 (Join-Path $env:TEMP "hermes-deploy-$dep.log")
"STATUS: $($d.status)"
$log | Select-String -Pattern "#\d+ [\d.]+ .*(SMOKE|ERRO:|Traceback|rror)|Rolling update completed|New container started|failed" | ForEach-Object { $_.Line.Trim() }
"log completo: " + (Join-Path $env:TEMP "hermes-deploy-$dep.log")
