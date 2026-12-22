# Build a single Windows EXE with PyInstaller.
# Run from the print-agent folder:
#   powershell -ExecutionPolicy Bypass -File build.ps1
$ErrorActionPreference = "Stop"

python -m pip install --upgrade pip
python -m pip install -r requirements.txt

python -m PyInstaller `
  --noconfirm `
  --onefile `
  --name sheetlux-agent `
  --hidden-import win32print `
  --hidden-import win32crypt `
  --collect-submodules requests `
  __main__.py

Write-Host ""
Write-Host "Built dist\\sheetlux-agent.exe"
Write-Host "Pair it with:  .\\dist\\sheetlux-agent.exe pair --url https://sheetlux.in"
