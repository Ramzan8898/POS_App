$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')

$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } elseif ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$adb = Join-Path $sdk 'platform-tools\adb.exe'
if (!(Test-Path $adb)) { throw "Android SDK adb not found at $adb" }

$devices = @(& $adb devices | Select-String '^emulator-\d+\s+device$' | ForEach-Object { ($_.Line -split '\s+')[0] })
if ($devices.Count -ne 1) { throw 'Start exactly one Android Studio emulator, then run this command again.' }
$device = $devices[0]
$installed = (& $adb -s $device shell dumpsys package com.pos) -join "`n"
if ($installed -notmatch '\bDEBUGGABLE\b') {
    $apk = Join-Path (Get-Location) '.expo\pos-dev-x86_64.apk'
    $abi = (& $adb -s $device shell getprop ro.product.cpu.abi).Trim()
    if ($abi -ne 'x86_64' -or !(Test-Path $apk)) { throw 'A matching POS debug build is required. Build it with npx expo run:android.' }
    & $adb -s $device install -r $apk
    if ($LASTEXITCODE -ne 0) { throw 'Could not install the POS debug build.' }
}

function Test-PosMetro {
    try { return (Invoke-RestMethod 'http://127.0.0.1:8081/status' -TimeoutSec 3) -eq 'packager-status:running' } catch { return $false }
}

function Start-PosOnEmulator {
    & $adb -s $device reverse tcp:8081 tcp:8081
    if ($LASTEXITCODE -ne 0) { throw 'Could not connect emulator to Metro.' }
    # Use the reversed connection for React Native's development server.
    $prefsPath = 'shared_prefs/com.pos_preferences.xml'
    & $adb -s $device shell run-as com.pos test -f $prefsPath
    $hasPrefs = $LASTEXITCODE -eq 0
    if ($hasPrefs) {
        $prefsText = (& $adb -s $device shell run-as com.pos cat $prefsPath) -join "`n"
        [xml]$prefs = $prefsText
    } else {
        [xml]$prefs = '<map />'
    }
    $hostNode = $prefs.SelectSingleNode('/map/string[@name="debug_http_host"]')
    if (!$hostNode -or $hostNode.InnerText -ne 'localhost:8081') {
        & $adb -s $device shell am force-stop com.pos
        if (!$hostNode) {
            $hostNode = $prefs.CreateElement('string')
            $hostNode.SetAttribute('name', 'debug_http_host')
            [void]$prefs.DocumentElement.AppendChild($hostNode)
        }
        $hostNode.InnerText = 'localhost:8081'
        $encoded = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($prefs.OuterXml))
        & $adb -s $device shell "run-as com.pos sh -c 'mkdir -p shared_prefs; echo $encoded | base64 -d > $prefsPath'"
        if ($LASTEXITCODE -ne 0) { throw 'Could not set the Metro host.' }
    }
    & $adb -s $device shell am start -n com.pos/.MainActivity
}

if (Test-PosMetro) {
    Write-Host 'Metro is already running on port 8081. Opening POS.'
    Start-PosOnEmulator
    return
}

$launcher = Start-Job -ScriptBlock {
    param($scriptPath)
    for ($i = 0; $i -lt 120; $i++) {
        try {
            if ((Invoke-RestMethod 'http://127.0.0.1:8081/status' -TimeoutSec 2) -eq 'packager-status:running') {
                & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $scriptPath
                return
            }
        } catch {}
        Start-Sleep -Seconds 1
    }
} -ArgumentList $PSCommandPath
try {
    & npx.cmd expo start --dev-client --port 8081
} finally {
    Stop-Job $launcher -ErrorAction SilentlyContinue
    Remove-Job $launcher -Force -ErrorAction SilentlyContinue
}
