$ErrorActionPreference = "Stop"

# Use D:\Temp when available to avoid C: drive space exhaustion
if (Test-Path "D:\") {
    New-Item -ItemType Directory -Force -Path "D:\Temp" | Out-Null
    $env:TEMP = "D:\Temp"
    $env:TMP = "D:\Temp"
}

# Forward USB device localhost:3001 to local PC backend
$adb = Join-Path $env:LOCALAPPDATA "Android\Sdk\platform-tools\adb.exe"
if (Test-Path $adb) {
    & $adb reverse tcp:3001 tcp:3001 | Out-Null
}

Set-Location $PSScriptRoot
flutter run @args

