param([switch]$Seed)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Push-Location $projectRoot
try {
    docker compose version | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Docker Compose is unavailable. Install/start Docker Desktop.' }
    docker info --format '{{.ServerVersion}}' | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Start Docker Desktop and try again.' }
    $dockerEnv = Join-Path $projectRoot '.env'
    if (-not (Test-Path -LiteralPath $dockerEnv)) {
        [IO.File]::WriteAllText($dockerEnv, '', [Text.UTF8Encoding]::new($false))
    }
    $settings = @{}
    foreach ($line in [IO.File]::ReadAllLines($dockerEnv)) {
        if ($line -match '^([A-Z_]+)=(.*)$') { $settings[$matches[1]] = $matches[2] }
    }
    # Add PostgreSQL settings without discarding existing service settings.
    $defaults = @{
        POSTGRES_DB='badminton_shop'; POSTGRES_APP_USER='badminton'; POSTGRES_PORT='5433';
        POSTGRES_APP_PASSWORD=[guid]::NewGuid().ToString('N');
        POSTGRES_PASSWORD=[guid]::NewGuid().ToString('N'); ADMINER_PORT='8081'
    }
    $dockerContent = [IO.File]::ReadAllText($dockerEnv).TrimEnd()
    foreach ($key in $defaults.Keys) {
        if (-not $settings.ContainsKey($key)) {
            $settings[$key] = $defaults[$key]
            $dockerContent += "`n$key=$($settings[$key])"
        }
        if (-not $settings[$key]) { throw "Missing $key in root .env" }
    }
    [IO.File]::WriteAllText($dockerEnv, $dockerContent.TrimStart() + "`n", [Text.UTF8Encoding]::new($false))
    $backendEnv = Join-Path $projectRoot 'backend/.env'
    if (-not (Test-Path -LiteralPath $backendEnv)) {
        Copy-Item -LiteralPath (Join-Path $projectRoot 'backend/.env.example') -Destination $backendEnv
    }
    $backendContent = [IO.File]::ReadAllText($backendEnv)
    $dbSettings = @{
        DB_CONNECTION='pgsql'; DB_HOST='127.0.0.1'; DB_PORT=$settings['POSTGRES_PORT'];
        DB_DATABASE=$settings['POSTGRES_DB']; DB_USERNAME=$settings['POSTGRES_APP_USER'];
        DB_PASSWORD=$settings['POSTGRES_APP_PASSWORD']; DB_URL=''
    }
    foreach ($key in $dbSettings.Keys) {
        $pattern = '(?m)^' + [regex]::Escape($key) + '=.*$'
        $replacement = $key + '=' + $dbSettings[$key]
        if ([regex]::IsMatch($backendContent, $pattern)) {
            $backendContent = [regex]::Replace($backendContent, $pattern, [System.Text.RegularExpressions.MatchEvaluator]{param($m) $replacement})
        } else { $backendContent += "`n$replacement`n" }
    }
    [IO.File]::WriteAllText($backendEnv, $backendContent, [Text.UTF8Encoding]::new($false))
    docker compose up -d --wait postgres adminer
    if ($LASTEXITCODE -ne 0) { throw 'Could not start PostgreSQL/Adminer.' }
    docker compose --profile tools build php
    if ($LASTEXITCODE -ne 0) { throw 'Could not build PHP tools.' }
    docker compose --profile tools run --rm php composer install --no-interaction --prefer-dist
    if ($LASTEXITCODE -ne 0) { throw 'Composer install failed.' }
    if ($backendContent -notmatch '(?m)^APP_KEY=[^\r\n]+') {
        docker compose --profile tools run --rm php php artisan key:generate
        if ($LASTEXITCODE -ne 0) { throw 'App key generation failed.' }
    }
    docker compose --profile tools run --rm php php artisan config:clear
    if ($LASTEXITCODE -ne 0) { throw 'Config clear failed.' }
    docker compose --profile tools run --rm php php artisan migrate --force
    if ($LASTEXITCODE -ne 0) { throw 'Migration failed.' }
    if ($Seed) {
        docker compose --profile tools run --rm php php artisan db:seed --force
        if ($LASTEXITCODE -ne 0) { throw 'Seed failed.' }
    }
    Write-Host "PostgreSQL: 127.0.0.1:$($settings['POSTGRES_PORT']) / $($settings['POSTGRES_DB'])"
    Write-Host "Adminer: http://127.0.0.1:$($settings['ADMINER_PORT'])"
    Write-Host 'Local credentials are in root .env (not committed). Adminer server: postgres (System: PostgreSQL).'
} finally { Pop-Location }
