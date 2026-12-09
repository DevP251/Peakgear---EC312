$ErrorActionPreference = "Stop"
$sdk = "C:\Users\THYLIN~1\AppData\Local\Android\Sdk"
$androidHome = "C:\Users\THYLIN~1\android-home"
$env:ANDROID_SDK_ROOT = $sdk
$env:ANDROID_HOME = $sdk
$env:ANDROID_SDK_HOME = $sdk
$env:ANDROID_USER_HOME = $androidHome
$env:ANDROID_EMULATOR_HOME = $androidHome
$env:ANDROID_AVD_HOME = Join-Path $androidHome "avd"
$env:TEMP = "C:\Users\THYLIN~1\android-tmp"
$env:TMP = $env:TEMP
New-Item -ItemType Directory -Force -Path $env:TEMP, $env:ANDROID_AVD_HOME | Out-Null

$emulator = Join-Path $sdk "emulator\emulator.exe"
$adb = Join-Path $sdk "platform-tools\adb.exe"
$avd = "Pixel_7"
$project = Split-Path $PSScriptRoot -Parent

if (-not (Test-Path $emulator)) {
  Write-Error "Khong tim thay emulator tai $emulator"
  exit 1
}

function Get-EmulatorState {
  $line = & $adb devices | Select-String "^emulator-\d+"
  if (-not $line) { return "" }
  return $line.ToString().Trim()
}

function Fit-EmulatorWindow {
  if (-not ("WinFit" -as [type])) {
    Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public class WinFit {
  public delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc lpEnumFunc, IntPtr lParam);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT r);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr after, int x, int y, int cx, int cy, uint flags);
  [DllImport("user32.dll")] public static extern bool SystemParametersInfo(int action, int p, out RECT r, int f);
  public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
}
"@
  }

  $work = New-Object WinFit+RECT
  [void][WinFit]::SystemParametersInfo(0x0030, 0, [ref]$work, 0)
  $maxH = [int](($work.Bottom - $work.Top) * 0.92)
  $maxW = [int](($work.Right - $work.Left) * 0.34)
  $targets = @(Get-Process -Name "qemu-system-x86_64","emulator" -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id)

  [WinFit]::EnumWindows({
    param($h, $l)
    $procId = 0
    [void][WinFit]::GetWindowThreadProcessId($h, [ref]$procId)
    if ($targets -notcontains $procId) { return $true }
    $sb = New-Object System.Text.StringBuilder 256
    [void][WinFit]::GetWindowText($h, $sb, 256)
    if ($sb.ToString() -notlike "Android Emulator*") { return $true }
    $r = New-Object WinFit+RECT
    [void][WinFit]::GetWindowRect($h, [ref]$r)
    $curW = $r.Right - $r.Left
    $curH = $r.Bottom - $r.Top
    if ($curW -lt 80 -or $curH -lt 80) { return $true }
    $overflow = $curH -gt $maxH -or $curW -gt $maxW -or $r.Top -lt $work.Top -or $r.Bottom -gt $work.Bottom
    if (-not $overflow) { return $true }
    $scale = 1.0
    if ($curH -gt $maxH) { $scale = [Math]::Min($scale, $maxH / $curH) }
    if ($curW -gt $maxW) { $scale = [Math]::Min($scale, $maxW / $curW) }
    $newW = [int]($curW * $scale)
    $newH = [int]($curH * $scale)
    [void][WinFit]::SetWindowPos($h, [IntPtr]::Zero, ($work.Left + 8), ($work.Top + 8), $newW, $newH, 0x0040)
    Write-Host "Emulator window ${curW}x${curH} -> ${newW}x${newH}"
    return $true
  }, [IntPtr]::Zero) | Out-Null
}

$state = Get-EmulatorState
$boot = ""
if ($state -match "device$") {
  $boot = (& $adb shell getprop sys.boot_completed).Trim()
}

if ($boot -ne "1") {
  if ($state -match "offline") {
    Write-Error "May ao dang offline. Tat cua so may ao roi chay lai lenh nay."
    exit 1
  }
  Write-Host "Opening $avd"
  $proc = Start-Process -FilePath $emulator -ArgumentList "-avd", $avd, "-no-snapshot" -WindowStyle Normal -PassThru
  $deadline = (Get-Date).AddMinutes(5)
  do {
    Start-Sleep -Seconds 3
    if ($proc.HasExited) {
      Write-Error "Pixel_7 da sap. Neu con hop crash, bam Don't send roi chay lai lenh."
      exit 1
    }
    $state = Get-EmulatorState
    $boot = ""
    if ($state -match "device$") {
      $boot = (& $adb shell getprop sys.boot_completed).Trim()
    }
    Write-Host "$state boot=$boot"
    Fit-EmulatorWindow
    if ($boot -eq "1") { break }
  } while ((Get-Date) -lt $deadline)
  if ($boot -ne "1") {
    Write-Error "$avd khong boot xong."
    exit 1
  }
}

Fit-EmulatorWindow

Set-Location $project
npx expo start --android
