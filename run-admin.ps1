$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot

if ([string]::IsNullOrWhiteSpace($env:FLASK_SECRET_KEY)) {
  $env:FLASK_SECRET_KEY = python -c "import secrets; print(secrets.token_hex(32))"
  if ($LASTEXITCODE -ne 0) {
    throw "Could not generate FLASK_SECRET_KEY."
  }
}

if ([string]::IsNullOrWhiteSpace($env:GITHUB_TOKEN)) {
  $secureToken = Read-Host "GitHub token for live publishing (press Enter to run locally)" -AsSecureString
  if ($secureToken.Length -gt 0) {
    $env:GITHUB_TOKEN = [System.Net.NetworkCredential]::new("", $secureToken).Password
  }
  Remove-Variable secureToken
}

if ([string]::IsNullOrWhiteSpace($env:GITHUB_TOKEN)) {
  Write-Host "Local-only mode. Saves update the local portfolio."
} else {
  Write-Host "GitHub publishing enabled. Use Save and publish in the dashboard."
}

Write-Host "Starting the portfolio admin at http://127.0.0.1:8000/admin"
python -m flask --app app run --port 8000
