$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendDir = Split-Path -Parent $scriptDir
$envFile = Join-Path $backendDir ".env"
$sqlFile = Join-Path $scriptDir "seed_demo.sql"

if (-not (Test-Path $envFile)) {
    Write-Error "Không tìm thấy $envFile. Hãy copy từ .env.example trước."
}

$envMap = @{}
Get-Content $envFile | ForEach-Object {
    $line = $_.Trim()
    if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
        $parts = $line.Split("=", 2)
        $envMap[$parts[0].Trim()] = $parts[1].Trim()
    }
}

$dbHost = if ($envMap["DB_HOST"]) { $envMap["DB_HOST"] } else { "localhost" }
$dbPort = if ($envMap["DB_PORT"]) { $envMap["DB_PORT"] } else { "5432" }
$dbName = if ($envMap["DB_NAME"]) { $envMap["DB_NAME"] } else { "fbus" }
$dbUser = if ($envMap["DB_USER"]) { $envMap["DB_USER"] } else { "postgres" }
$dbPass = if ($envMap["DB_PASSWORD"]) { $envMap["DB_PASSWORD"] } else { "123456" }

$psql = Get-Command psql -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source
if (-not $psql) {
    $candidates = @(
        "C:\Program Files\PostgreSQL\17\bin\psql.exe",
        "C:\Program Files\PostgreSQL\16\bin\psql.exe",
        "C:\Program Files\PostgreSQL\15\bin\psql.exe"
    )
    $psql = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
}

if (-not $psql) {
    Write-Error "Không tìm thấy psql.exe. Hãy cài PostgreSQL hoặc thêm thư mục bin vào PATH."
}

$env:PGPASSWORD = $dbPass
$env:PGCLIENTENCODING = "UTF8"
& $psql -h $dbHost -p $dbPort -U $dbUser -d $dbName -v ON_ERROR_STOP=1 -f $sqlFile
if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
}

Write-Host "Seed demo data thành công vào database '$dbName' ($dbHost`:$dbPort)!" -ForegroundColor Green
