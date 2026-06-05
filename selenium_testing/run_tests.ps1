# run_tests.ps1 — Run Selenium tests for MSME Inventory Platform
# Usage:
#   .\run_tests.ps1                     # all journeys
#   .\run_tests.ps1 -Journey 1          # single journey
#   .\run_tests.ps1 -Test test_1_5      # specific test by name
#   .\run_tests.ps1 -Headless           # headless mode (no browser window)
#
# Prerequisites:
#   1. Backend running: cd backend; .\venv\Scripts\Activate.ps1; python manage.py runserver
#   2. Frontend running: cd frontend; npm run dev
#   3. Selenium venv active (see setup below)

param(
    [int]$Journey = 0,
    [string]$Test = "",
    [switch]$Headless,
    [switch]$Setup
)

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path

# ── First-time setup ──────────────────────────────────────────────────────────
if ($Setup) {
    Write-Host "Setting up Selenium testing environment..." -ForegroundColor Cyan
    python -m venv "$ScriptDir\.venv"
    & "$ScriptDir\.venv\Scripts\pip.exe" install -r "$ScriptDir\requirements.txt"
    Write-Host "Setup complete. Run without -Setup to execute tests." -ForegroundColor Green
    exit 0
}

# ── Activate venv ─────────────────────────────────────────────────────────────
$VenvPython = "$ScriptDir\.venv\Scripts\python.exe"
$VenvPytest = "$ScriptDir\.venv\Scripts\pytest.exe"

if (-not (Test-Path $VenvPython)) {
    Write-Host "Venv not found. Run: .\run_tests.ps1 -Setup" -ForegroundColor Red
    exit 1
}

# ── Build pytest arguments ────────────────────────────────────────────────────
$PytestArgs = @(
    "--tb=short",
    "--html=report.html",
    "--self-contained-html",
    "-v"
)

$TestTargets = @()

if ($Headless) {
    $env:SELENIUM_HEADLESS = "1"
}

if ($Test) {
    $PytestArgs += "-k"
    $PytestArgs += $Test
    $TestTargets = @(
        Get-ChildItem -Path $ScriptDir -Filter "test_journey*.py" -File |
        Sort-Object Name |
        ForEach-Object { $_.FullName }
    )
} elseif ($Journey -gt 0) {
    $TestTargets = @(
        Get-ChildItem -Path $ScriptDir -Filter "test_journey${Journey}_*.py" -File |
        Sort-Object Name |
        ForEach-Object { $_.FullName }
    )
} else {
    $TestTargets = @(
        Get-ChildItem -Path $ScriptDir -Filter "test_journey*.py" -File |
        Sort-Object Name |
        ForEach-Object { $_.FullName }
    )
}

if ($TestTargets.Count -eq 0) {
    Write-Host "No matching test files were found in $ScriptDir." -ForegroundColor Red
    exit 1
}

# ── Run ───────────────────────────────────────────────────────────────────────
Write-Host ""
Write-Host "Running: pytest $($PytestArgs -join ' ')" -ForegroundColor Cyan
Write-Host ""

Set-Location $ScriptDir
& $VenvPytest @PytestArgs @TestTargets

$ExitCode = $LASTEXITCODE
Write-Host ""
if ($ExitCode -eq 0) {
    Write-Host "All tests passed." -ForegroundColor Green
} else {
    Write-Host "Some tests failed. See report.html for details." -ForegroundColor Red
}
exit $ExitCode
