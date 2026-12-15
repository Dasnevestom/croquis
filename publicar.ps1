# Sube la versión actual de Croquis a GitHub Pages.
# Uso:  .\publicar.ps1 "qué cambió"
# En uno o dos minutos el iPad la ve (al abrir la app con internet baja la versión nueva).
param([string]$Mensaje = "Actualizar Croquis")

$git = 'C:\Program Files\Git\cmd\git.exe'
Set-Location $PSScriptRoot

& $git add -A
& $git diff --cached --quiet
if ($LASTEXITCODE -eq 0) {
  Write-Host "No hay cambios para publicar."
  exit 0
}
& $git commit -m $Mensaje
if ($LASTEXITCODE -ne 0) { exit 1 }
& $git push
if ($LASTEXITCODE -ne 0) { exit 1 }
Write-Host "Publicado. En uno o dos minutos esta en linea."
