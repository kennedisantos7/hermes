# Gera coolify\Dockerfile com todos os arquivos do sistema num unico pacote .tar.gz em base64.
# Estrutura do pacote:
#   criativos/   semente do volume (skills, templates, clientes, notas)
#   bin/         hx, ops, criativos-diag, criativos-thumb, criativos-start
#   init/        03-criativos-seed (cont-init do s6)
#   painel/      server.py, index.html
#   smoke_test.py
$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$tmp = Join-Path $env:TEMP "hermes-pacote-$(Get-Random)"
$pk = Join-Path $tmp "pacote"
$ex = Join-Path $tmp "extra"
New-Item -ItemType Directory -Force "$pk\bin", "$pk\init", "$ex\painel" | Out-Null
try {
  Copy-Item -Recurse (Join-Path $root "seed\criativos") (Join-Path $pk "criativos")
  foreach ($f in "hx", "ops", "criativos-diag", "criativos-thumb", "criativos-start", "drive-conectar", "criativos-cota", "criativos-vigia", "criativos-drive") { Copy-Item (Join-Path $root "image\$f") "$pk\bin\" }
  Copy-Item (Join-Path $root "image\03-criativos-seed") "$pk\init\"
  Copy-Item (Join-Path $root "image\hermes-mcp-run") "$pk\init\"
  Copy-Item (Join-Path $root "image\smoke_test.py") "$pk\"
  # pacote EXTRA (arquivo montado do Coolify, fora do limite do Dockerfile): painel + notas
  Copy-Item (Join-Path $root "painel\server.py"), (Join-Path $root "painel\pedidos.py"), (Join-Path $root "painel\index.html") "$ex\painel\"
  Copy-Item -Recurse (Join-Path $root "painel\static") (Join-Path $ex "painel\static")
  Move-Item (Join-Path $pk "criativos\NOTAS-INSTALACAO.md") (Join-Path $ex "NOTAS-INSTALACAO.md")
  # arquivos binarios para o volume (ex.: recortes de fotos feitos no PC): copiados sem sobrescrever nada
  if (Test-Path (Join-Path $root "extra-arquivos")) { Copy-Item -Recurse (Join-Path $root "extra-arquivos") (Join-Path $ex "arquivos") }
  # fim de linha LF em tudo que e texto (inclui scripts sem extensao)
  Get-ChildItem -Recurse -File $pk, $ex | Where-Object { $_.Extension -in "", ".md", ".py", ".html", ".json", ".txt", ".sh", ".css", ".js" } | ForEach-Object {
    $t = [IO.File]::ReadAllText($_.FullName) -replace "`r`n", "`n"
    [IO.File]::WriteAllText($_.FullName, $t, (New-Object Text.UTF8Encoding $false))
  }
  $tgz = Join-Path $tmp "pacote.txz"
  # xz (o tar do Windows nao tem xz; o Python tem) - comprime ~25% melhor que gzip
  & python -I -c "import tarfile,sys; t=tarfile.open(sys.argv[1],'w:xz',preset=9); t.add(sys.argv[2],arcname='.'); t.close()" $tgz $pk
  if ($LASTEXITCODE -ne 0) { throw "tar falhou" }
  $b64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($tgz))
  $txz2 = Join-Path $tmp "extra.txz"
  & python -I -c "import tarfile,sys; t=tarfile.open(sys.argv[1],'w:xz',preset=9); t.add(sys.argv[2],arcname='.'); t.close()" $txz2 $ex
  $b64extra = [Convert]::ToBase64String([IO.File]::ReadAllBytes($txz2))
  [IO.File]::WriteAllText((Join-Path $root "pacote-extra.b64"), $b64extra)
  "pacote extra (arquivo montado): {0:N0} KB" -f ($b64extra.Length / 1KB)
  $runs = for ($i = 0; $i -lt $b64.Length; $i += 60000) {
    "RUN printf '%s' '" + $b64.Substring($i, [Math]::Min(60000, $b64.Length - $i)) + "' >> /tmp/pacote.b64"
  }
  $df = Get-Content -Raw (Join-Path $root "Dockerfile.template")
  $df = $df.Replace("__PACOTE_RUNS__", ($runs -join "`n")) -replace "`r`n", "`n"
  [IO.File]::WriteAllText((Join-Path $root "Dockerfile"), $df, (New-Object Text.UTF8Encoding $false))
  $tam = (Get-Item (Join-Path $root "Dockerfile")).Length
  "pacote: {0:N0} KB; Dockerfile gerado: {1} bytes" -f ($b64.Length / 1KB), $tam
  # o Coolify passa o Dockerfile em base64 num unico argumento de shell (limite ~128 KB)
  if ($tam -gt 90000) { throw "Dockerfile com $tam bytes passa do limite de 90 KB: tire arquivos grandes da semente" }
} finally { Remove-Item -Recurse -Force $tmp }
