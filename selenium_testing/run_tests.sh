#!/usr/bin/env bash
# run_tests.sh — Run Selenium tests for MSME Inventory Platform (Git Bash / WSL)
# Usage:
#   ./run_tests.sh                    # all journeys
#   ./run_tests.sh --journey 1        # single journey
#   ./run_tests.sh --test test_1_5    # specific test by name
#   ./run_tests.sh --headless         # headless (no browser window)
#   ./run_tests.sh --setup            # first-time venv setup

set -e
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

JOURNEY=""
TEST_FILTER=""
HEADLESS=0
SETUP=0

while [[ $# -gt 0 ]]; do
    case "$1" in
        --journey) JOURNEY="$2"; shift 2 ;;
        --test)    TEST_FILTER="$2"; shift 2 ;;
        --headless) HEADLESS=1; shift ;;
        --setup)   SETUP=1; shift ;;
        *) echo "Unknown argument: $1"; exit 1 ;;
    esac
done

VENV_PYTHON="$SCRIPT_DIR/.venv/Scripts/python.exe"
VENV_PYTEST="$SCRIPT_DIR/.venv/Scripts/pytest.exe"

# First-time setup
if [[ $SETUP -eq 1 ]]; then
    echo "Setting up Selenium testing environment..."
    python -m venv "$SCRIPT_DIR/.venv"
    "$SCRIPT_DIR/.venv/Scripts/pip.exe" install -r "$SCRIPT_DIR/requirements.txt"
    echo "Setup complete."
    exit 0
fi

if [[ ! -f "$VENV_PYTHON" ]]; then
    echo "Venv not found. Run: ./run_tests.sh --setup"
    exit 1
fi

[[ $HEADLESS -eq 1 ]] && export SELENIUM_HEADLESS=1

cd "$SCRIPT_DIR"

PYTEST_ARGS=("--tb=short" "--html=report.html" "--self-contained-html" "-v")

if [[ -n "$TEST_FILTER" ]]; then
    PYTEST_ARGS+=("-k" "$TEST_FILTER")
elif [[ -n "$JOURNEY" ]]; then
    PYTEST_ARGS+=("test_journey${JOURNEY}_*.py")
else
    PYTEST_ARGS+=("test_journey*.py")
fi

echo ""
echo "Running: pytest ${PYTEST_ARGS[*]}"
echo ""

"$VENV_PYTEST" "${PYTEST_ARGS[@]}"
