param(
    [int]$WaitSeconds = 120
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$env:PGCLIENTENCODING = "UTF8"

$repoRoot = Split-Path -Parent $PSScriptRoot
$backendDir = Join-Path $repoRoot "backend"
$envPath = Join-Path $backendDir ".env"
$prepareDemoScript = Join-Path $PSScriptRoot "prepare-demo.ps1"

if (-not (Test-Path $envPath)) {
    Write-Error "Khong tim thay $envPath"
    exit 1
}

$psql = Get-Command psql -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source
if (-not $psql) {
    $psql = Get-ChildItem "C:\Program Files\PostgreSQL" -Recurse -Filter "psql.exe" -ErrorAction SilentlyContinue |
        Select-Object -First 1 -ExpandProperty FullName
}
if (-not $psql) {
    Write-Error "Khong tim thay psql.exe. Hay cai PostgreSQL client hoac them psql vao PATH."
    exit 1
}

# 1. Doc cau hinh tu backend/.env
$cfg = @{}
Get-Content $envPath | Where-Object { $_ -match '=' -and $_ -notmatch '^#' } | ForEach-Object {
    $k, $v = $_ -split '=', 2
    $cfg[$k.Trim()] = $v.Trim()
}
$dbHost = if ($cfg['DB_HOST']) { $cfg['DB_HOST'] } else { "localhost" }
$dbPort = if ($cfg['DB_PORT']) { $cfg['DB_PORT'] } else { "5432" }
$dbName = if ($cfg['DB_NAME']) { $cfg['DB_NAME'] } else { "fbus" }
$dbUser = if ($cfg['DB_USER']) { $cfg['DB_USER'] } else { $cfg['DB_USERNAME'] }
$env:PGPASSWORD = $cfg['DB_PASSWORD']

# 2. Dung backend cu tren port 8080 (neu dang chay)
$existing8080 = Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty OwningProcess -Unique
if ($existing8080) {
    Write-Host "==> Dang dung process cu tren port 8080 (PID: $($existing8080 -join ', '))..." -ForegroundColor Yellow
    foreach ($procId in $existing8080) {
        Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
    }
    Start-Sleep -Seconds 2
}

# 3. Drop va tao lai database local
Write-Host "==> Dang DROP & CREATE DATABASE '$dbName' tren $dbHost`:$dbPort..." -ForegroundColor Cyan
$resetSql = @"
SELECT pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE datname = '$dbName' AND pid <> pg_backend_pid();
DROP DATABASE IF EXISTS "$dbName";
CREATE DATABASE "$dbName";
"@
$resetSql | & $psql -h $dbHost -p $dbPort -U $dbUser -d postgres -v ON_ERROR_STOP=1
if ($LASTEXITCODE -ne 0) {
    Write-Error "Drop/Create database that bai (exit code $LASTEXITCODE)."
    exit $LASTEXITCODE
}

# 4. Khoi dong Backend trong cua so PowerShell moi (Flyway tu dong migrate + seed)
Write-Host "==> Dang khoi dong Backend (mvn spring-boot:run) trong cua so moi..." -ForegroundColor Cyan
$backendCmd = "Set-Location '$backendDir'; mvn spring-boot:run"
Start-Process powershell -ArgumentList "-NoExit", "-Command", $backendCmd

# 5. Cho Backend san sang (http://localhost:8080/api/health)
Write-Host "==> Dang cho Backend + Flyway khoi dong xong (toi da ${WaitSeconds}s)..." -ForegroundColor Yellow
$ready = $false
$deadline = (Get-Date).AddSeconds($WaitSeconds)
while ((Get-Date) -lt $deadline) {
    try {
        $resp = Invoke-WebRequest -Uri "http://localhost:8080/api/health" -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
        if ($resp.StatusCode -eq 200) {
            $ready = $true
            break
        }
    } catch {
        Start-Sleep -Seconds 2
    }
}

if (-not $ready) {
    Write-Error "Backend chua san sang sau ${WaitSeconds}s. Hay kiem tra cua so Backend."
    exit 1
}
Write-Host "==> Backend da san sang tai http://localhost:8080!" -ForegroundColor Green

# 6. Chay seed demo dong (prepare-demo.ps1 -Target local)
& $prepareDemoScript -Target local
if ($LASTEXITCODE -ne 0) {
    Write-Error "prepare-demo.ps1 that bai (exit code $LASTEXITCODE)."
    exit $LASTEXITCODE
}

Write-Host ""
Write-Host "=== HOAN TAT RESET LOCAL ===" -ForegroundColor Green
Write-Host "  - Backend:  http://localhost:8080" -ForegroundColor White
Write-Host "  - Frontend: http://localhost:3000" -ForegroundColor White
Write-Host "  - GPS-Bus:  http://localhost:3001" -ForegroundColor White
