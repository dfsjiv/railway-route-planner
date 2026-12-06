$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$port = 43871
$url = "http://127.0.0.1:$port/"
Set-Location -LiteralPath $root
$local = Join-Path $root '.local'
$env:TEMP = Join-Path $local 'tmp'
$env:TMP = $env:TEMP
$env:npm_config_cache = Join-Path $local 'npm-cache'
New-Item -ItemType Directory -Force -Path $env:TEMP | Out-Null
$pidFile = Join-Path $local 'stable-preview.pid'
$vite = Join-Path $root 'node_modules\vite\bin\vite.js'
$listener = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue
if ($listener) {
    $processId = ($listener | Select-Object -First 1).OwningProcess
    $process = Get-CimInstance Win32_Process -Filter "ProcessId=$processId"
    if (!(Test-Path -LiteralPath $pidFile) -or (Get-Content -Raw -LiteralPath $pidFile).Trim() -ne [string]$processId -or $process.CommandLine.IndexOf($vite,[StringComparison]::OrdinalIgnoreCase) -lt 0) {
        throw "Port $port is in use by another process. No alternative port was opened."
    }
}
if (!(Test-Path -LiteralPath $vite)) {
    & npm.cmd ci --no-audit --no-fund
    if ($LASTEXITCODE) { throw 'Dependency installation failed.' }
}
& npm.cmd run build
if ($LASTEXITCODE) { throw 'The production build failed.' }
if (!$listener) {
    $node = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
    $proc = Start-Process -FilePath $node -ArgumentList @(('"' + $vite + '"'), 'preview', '--host', '127.0.0.1', '--port', [string]$port, '--strictPort') -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput (Join-Path $local 'stable-preview.out') -RedirectStandardError (Join-Path $local 'stable-preview.err') -PassThru
    Set-Content -LiteralPath $pidFile -Value $proc.Id
}
$client = New-Object System.Net.WebClient
$client.Proxy = $null
try {
    for ($attempt = 0; $attempt -lt 24; $attempt++) {
        try { $html = $client.DownloadString($url) } catch { $html = '' }
        if ($html.Contains('<title>Railway Route Planner</title>')) {
            Write-Host "Railway Route Planner is ready at $url"
            return
        }
        Start-Sleep -Milliseconds 250
    }
    throw "Preview failed to respond. Check .local/stable-preview.err."
} finally { $client.Dispose() }
