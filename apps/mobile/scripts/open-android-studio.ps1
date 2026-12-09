$studio = "C:\Program Files\Android\Android Studio\bin\studio64.exe"
$project = Split-Path $PSScriptRoot -Parent

if (-not (Test-Path $studio)) {
  Write-Error "Khong tim thay Android Studio tai $studio"
  exit 1
}

Start-Process -FilePath $studio -ArgumentList $project
