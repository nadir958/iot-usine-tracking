param(
  [string]$Message = "Update application"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

Write-Host "1/4 Vérification Python Worker..." -ForegroundColor Cyan
python -m py_compile "$root\python-worker\main.py" "$root\python-worker\db.py" "$root\python-worker\rssi_filter.py"

Write-Host "2/4 Vérification Node API..." -ForegroundColor Cyan
node -c "$root\node-api\src\index.js"
node -c "$root\node-api\src\db.js"
node -c "$root\node-api\src\middleware\auth.js"
node -c "$root\node-api\src\routes\auth.js"
node -c "$root\node-api\src\routes\admin.js"
node -c "$root\node-api\src\routes\dashboard.js"

Write-Host "3/4 Lint & Build Frontend..." -ForegroundColor Cyan
Push-Location "$root\frontend"
npm run lint
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "Échec du lint Frontend (code $LASTEXITCODE)" }
npm run build
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "Échec du build Frontend (code $LASTEXITCODE)" }
Pop-Location

Write-Host "4/4 Commit & Push vers GitHub..." -ForegroundColor Cyan
$status = git status --porcelain
if ($status) {
  git add -A
  git commit -m $Message
} else {
  Write-Host "Aucune modification locale à commiter." -ForegroundColor Yellow
}

$env:GIT_TERMINAL_PROMPT = "0"
$env:GCM_INTERACTIVE = "never"
$pushUrl = git config branch.main.remote
if (-not $pushUrl) { $pushUrl = "origin" }
git -c http.version=HTTP/1.1 push $pushUrl main
if ($LASTEXITCODE -ne 0) { throw "Échec du git push (code $LASTEXITCODE)" }

Write-Host "Terminé ! GitHub Actions (CI/CD + GitHub Pages + Oracle) est déclenché." -ForegroundColor Green
