<#
  freightOps photo helper for a depot Windows PC.

  Watches a folder. Any photo put in it (copied from the camera's SD card, or
  saved there) is sent to freightOps and then moved to the "Sent" folder
  beside it. A scaler then finds the photos waiting on the Trailer photos
  page, already sorted into trailers.

  Needs Windows 10 or 11 (curl.exe and PowerShell are built in). Nothing to install.
  Settings come from freightops-photo-drop.config.json next to this script:
    { "url": "https://freight-ops.millerdevs.com", "key": "fdp_...", "folder": "C:\\FreightOpsPhotos\\Drop" }
#>
param(
    [string]$ConfigPath = (Join-Path $PSScriptRoot 'freightops-photo-drop.config.json'),
    [switch]$Once
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path $ConfigPath)) {
    Write-Host "Missing settings file: $ConfigPath"
    exit 1
}

$config = Get-Content $ConfigPath -Raw | ConvertFrom-Json
$url = ([string]$config.url).TrimEnd('/') + '/api/photo-drop'
$key = [string]$config.key
$folder = [string]$config.folder
$sent = Join-Path (Split-Path $folder -Parent) 'Sent'
$logFile = Join-Path (Split-Path $folder -Parent) 'helper.log'
$settleSeconds = 5
$pauseSeconds = 10

New-Item -ItemType Directory -Force -Path $folder, $sent | Out-Null

function Write-Log([string]$message) {
    $line = '{0:yyyy-MM-dd HH:mm:ss}  {1}' -f (Get-Date), $message
    Write-Host $line
    Add-Content -Path $logFile -Value $line
}

function Send-Photo([System.IO.FileInfo]$file) {
    $taken = $file.LastWriteTimeUtc.ToString('o')
    $arguments = @(
        '--silent', '--show-error', '--max-time', '120',
        '--output', 'NUL', '--write-out', '%{http_code}',
        '--header', "Authorization: Bearer $key",
        '--header', 'Accept: application/json',
        '--form', "photo=@$($file.FullName)",
        '--form', "taken_at=$taken",
        $url
    )

    return (& curl.exe @arguments)
}

function Move-ToSent([System.IO.FileInfo]$file) {
    $day = Join-Path $sent (Get-Date -Format 'yyyy-MM-dd')
    New-Item -ItemType Directory -Force -Path $day | Out-Null
    $target = Join-Path $day $file.Name
    $n = 1

    while (Test-Path $target) {
        $target = Join-Path $day ('{0}-{1}{2}' -f $file.BaseName, $n, $file.Extension)
        $n++
    }

    Move-Item -LiteralPath $file.FullName -Destination $target
}

Write-Log "Watching $folder. Photos go to $url"

do {
    $stop = $false

    $photos = Get-ChildItem -LiteralPath $folder -Recurse -File -ErrorAction SilentlyContinue |
        Where-Object {
            $_.Extension -match '^\.(jpe?g)$' -and
            $_.LastWriteTime -lt (Get-Date).AddSeconds(-$settleSeconds)
        } |
        Sort-Object LastWriteTime

    foreach ($photo in $photos) {
        try {
            $code = Send-Photo $photo

            if ($code -eq '200' -or $code -eq '201') {
                Move-ToSent $photo
                Write-Log "Sent $($photo.Name)"
            }
            elseif ($code -eq '401') {
                Write-Log 'The key was refused. Ask for a new one. Waiting a minute.'
                Start-Sleep -Seconds 60
                break
            }
            else {
                Write-Log "Could not send $($photo.Name) (answer $code). Will try again."
            }
        }
        catch {
            Write-Log "Could not send $($photo.Name): $($_.Exception.Message). Will try again."
            break
        }
    }

    if (-not $Once) {
        Start-Sleep -Seconds $pauseSeconds
    }
    else {
        $stop = $true
    }
} until ($stop)
