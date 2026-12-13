$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $root "backend\itinerary-service"
$web = Join-Path $root "web"
$dataDir = Join-Path $root "backend\local-data"

Write-Host "Building web..."
Push-Location $web
npm.cmd run build
Pop-Location

Write-Host "Building local API..."
Push-Location $backend
npm.cmd run build

if (-not $env:LOCAL_API_PORT) {
  $env:LOCAL_API_PORT = "3333"
}

if (-not $env:LOCAL_API_HOST) {
  $env:LOCAL_API_HOST = "127.0.0.1"
}

if (-not $env:LOCAL_DATA_DIR) {
  $env:LOCAL_DATA_DIR = $dataDir
}

if (-not $env:LOCAL_WEB_DIR) {
  $env:LOCAL_WEB_DIR = Join-Path $web "dist"
}

Write-Host "Starting Casa Forte local stack on port $env:LOCAL_API_PORT..."
node --env-file-if-exists=.env dist/local-server.js
Pop-Location
