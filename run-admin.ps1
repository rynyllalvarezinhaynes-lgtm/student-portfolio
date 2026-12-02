$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot

if ([string]::IsNullOrWhiteSpace($env:FLASK_SECRET_KEY)) {
  $env:FLASK_SECRET_KEY = python -c "import secrets; print(secrets.token_hex(32))"
  if ($LASTEXITCODE -ne 0) {
    throw "Could not generate FLASK_SECRET_KEY."
  }
}

$secureToken = Read-Host "Fine-grained GitHub token (press Enter for local-only saves)" -AsSecureString
if ($secureToken.Length -gt 0) {
  $env:GITHUB_TOKEN = [System.Net.NetworkCredential]::new("", $secureToken).Password
} else {
  Remove-Item Env:\GITHUB_TOKEN -ErrorAction SilentlyContinue
}
Remove-Variable secureToken

Write-Host "Starting the portfolio admin at http://127.0.0.1:8000/admin"
python -m flask --app app run --port 8000
