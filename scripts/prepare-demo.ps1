param(
    [ValidateSet("local", "supabase")]
    [string]$Target = "local",
    [string]$DbUrl = $env:SUPABASE_DB_URL
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$env:PGCLIENTENCODING = "UTF8"

$repoRoot = Split-Path -Parent $PSScriptRoot
$sqlFile = Join-Path $PSScriptRoot "prepare-demo.sql"

$psql = Get-Command psql -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source
if (-not $psql) {
    $psql = Get-ChildItem "C:\Program Files\PostgreSQL" -Recurse -Filter "psql.exe" -ErrorAction SilentlyContinue |
        Select-Object -First 1 -ExpandProperty FullName
}
if (-not $psql) {
    Write-Error "Khong tim thay psql.exe. Hay cai PostgreSQL client hoac them psql vao PATH."
    exit 1
}

if ($Target -eq "local") {
    $envPath = Join-Path $repoRoot "backend\.env"
    if (-not (Test-Path $envPath)) {
        Write-Error "Khong tim thay backend\.env de doc cau hinh DB local."
        exit 1
    }
    $cfg = @{}
    Get-Content $envPath | Where-Object { $_ -match '=' -and $_ -notmatch '^#' } | ForEach-Object {
        $k, $v = $_ -split '=', 2
        $cfg[$k.Trim()] = $v.Trim()
    }
    $dbUser = if ($cfg['DB_USER']) { $cfg['DB_USER'] } else { $cfg['DB_USERNAME'] }
    $env:PGPASSWORD = $cfg['DB_PASSWORD']

    Write-Host "==> Dang chuan bi du lieu demo dong tren Postgres LOCAL ($($cfg['DB_HOST']):$($cfg['DB_PORT'])/$($cfg['DB_NAME']))..." -ForegroundColor Cyan
    & $psql -h $cfg['DB_HOST'] -p $cfg['DB_PORT'] -U $dbUser -d $cfg['DB_NAME'] -v ON_ERROR_STOP=1 -f $sqlFile
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Chay prepare-demo.sql that bai (exit code $LASTEXITCODE)."
        exit $LASTEXITCODE
    }
} else {
    if (-not $DbUrl) {
        Write-Error "Thieu -DbUrl hoac bien moi truong SUPABASE_DB_URL cho -Target supabase."
        exit 1
    }
    Write-Host "==> Dang chuan bi du lieu demo dong tren SUPABASE..." -ForegroundColor Cyan
    & $psql $DbUrl -v ON_ERROR_STOP=1 -f $sqlFile
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Chay prepare-demo.sql tren Supabase that bai (exit code $LASTEXITCODE)."
        exit $LASTEXITCODE
    }
}

Write-Host "==> HOAN TAT! 2 chuyen demo (FB-04-IN & FB-01-IN) khoi hanh sau 5 phut da san sang quet QR." -ForegroundColor Green
