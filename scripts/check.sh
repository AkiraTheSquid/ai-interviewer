#!/usr/bin/env bash
# Is the repo healthy? One command, from anywhere:
#
#     scripts/check.sh             everything that needs no browser
#     scripts/check.sh --browser   also the orb page in headless Chrome (slow; needs
#                                  playwright-core and Google Chrome)
#
# Steps: what is tracked + the interview script + the README's map (check_repo.py),
# Python lint (ruff, settings in pyproject.toml), the voice server's tests (no OpenAI),
# JavaScript and shell syntax, and a build of grant-intelligence/ when that folder is there.
#
# A step whose tool is missing is skipped with a note on your machine, and fails under
# CI (CI=true), so a run there cannot pass by checking nothing. Exits 1 if a step failed.
# Nothing is written into the repo: builds and test data go to a temporary folder.

set -u
cd "$(dirname "$0")/.." || exit 1

RUFF_VERSION=0.17.7
BROWSER=0
for arg in "$@"; do
  case "$arg" in
    --browser) BROWSER=1 ;;
    -h|--help) sed -n '2,14p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "check.sh: unknown argument: $arg" >&2; exit 2 ;;
  esac
done

export PYTHONDONTWRITEBYTECODE=1
TMP=$(mktemp -d) || exit 1
trap 'rm -rf "$TMP"' EXIT
FAILED=()
SKIPPED=()

step() {   # step <name> <command...>: run it, remember a failure, carry on
  local name=$1; shift
  printf '\n== %s\n' "$name"
  if "$@"; then echo "ok: $name"; else echo "FAILED: $name"; FAILED+=("$name"); fi
}

missing() {   # missing <name> <what is not there>: a skip here, a failure under CI
  printf '\n== %s\n' "$1"
  if [ "${CI:-}" = "true" ]; then
    echo "FAILED: $1 ($2)"; FAILED+=("$1")
  else
    echo "skipped: $1 ($2)"; SKIPPED+=("$1")
  fi
}

have() { command -v "$1" >/dev/null 2>&1; }

# --- 1. the repo itself ---------------------------------------------------------------
step "tracked files, interview script, README map" python3 scripts/check_repo.py

# --- 2. Python lint -------------------------------------------------------------------
if have ruff; then RUFF=(ruff)
elif have uvx; then RUFF=(uvx "ruff@$RUFF_VERSION")
elif have pipx; then RUFF=(pipx run "ruff==$RUFF_VERSION")
else RUFF=()
fi
if [ ${#RUFF[@]} -gt 0 ]; then
  step "python lint (ruff)" "${RUFF[@]}" check .
else
  missing "python lint (ruff)" "no ruff, uvx or pipx on PATH"
fi

# --- 3. the voice server's tests ------------------------------------------------------
# Each voice/tests/test_*.py runs as a script (VOICE_FAKE: no OpenAI, a throwaway data folder).
if [ -x voice/.venv/bin/python ]; then PY=$PWD/voice/.venv/bin/python
elif python3 -c 'import fastapi, httpx, multipart' 2>/dev/null; then PY=python3
else PY=
fi
voice_tests() {
  local t status=0
  for t in voice/tests/test_*.py; do
    [ -e "$t" ] || { echo "no voice/tests/test_*.py"; return 1; }
    echo "-- $t"
    # Run as a script, a file with no runner at the bottom would pass without testing anything.
    grep -q '__name__ == "__main__"' "$t" || { echo "$t has no \`if __name__ == \"__main__\"\` runner"; status=1; continue; }
    TMPDIR=$TMP "$PY" "$t" || status=1   # the test's data folder goes under $TMP
  done
  return $status
}
if [ -n "$PY" ]; then
  step "voice server tests" voice_tests
else
  missing "voice server tests" "no voice/.venv and python3 lacks voice/requirements.txt: python3 -m venv voice/.venv && voice/.venv/bin/pip install -r voice/requirements.txt"
fi

# --- 4. JavaScript syntax -------------------------------------------------------------
js_syntax() {
  local f status=0 n=0
  for f in voice/static/*.js voice/tests/*.cjs scripts/*.mjs grant-intelligence/scripts/*.mjs; do
    [ -e "$f" ] || continue
    n=$((n + 1))
    node --check "$f" || status=1
  done
  echo "$n files"
  return $status
}
if have node; then
  step "javascript syntax" js_syntax
else
  missing "javascript syntax" "no node on PATH"
fi

# --- 4b. shell scripts ----------------------------------------------------------------
# Errors only (a script that cannot run as written). Warnings are left to the author.
sh_lint() {
  local f files=()
  for f in scripts/*.sh deploy/*.sh; do [ -e "$f" ] && files+=("$f"); done
  echo "${#files[@]} files"
  shellcheck -S error "${files[@]}"
}
if have shellcheck; then
  step "shell scripts (shellcheck, errors only)" sh_lint
else
  missing "shell scripts (shellcheck, errors only)" "no shellcheck on PATH"
fi

# --- 5. grant-intelligence builds -----------------------------------------------------
gi_build() {
  (cd grant-intelligence && node_modules/.bin/vite build --logLevel warn --outDir "$TMP/gi" --emptyOutDir) \
    && [ -s "$TMP/gi/app.js" ] && [ -s "$TMP/gi/app.css" ]
}
if [ -f grant-intelligence/package.json ]; then
  if ! have node; then
    missing "grant-intelligence build" "no node on PATH"
  elif [ ! -x grant-intelligence/node_modules/.bin/vite ]; then
    if [ "${CI:-}" = "true" ]; then
      step "grant-intelligence install" npm --prefix grant-intelligence ci --no-audit --no-fund
      step "grant-intelligence build" gi_build
    else
      missing "grant-intelligence build" "run: (cd grant-intelligence && npm ci)"
    fi
  else
    step "grant-intelligence build" gi_build
  fi
fi

# --- 6. the orb page in a real browser (asked for) ------------------------------------
if [ "$BROWSER" = 1 ]; then
  if have node && [ -x voice/.venv/bin/python ]; then   # the test starts the server with voice/.venv
    step "orb page in headless Chrome" node voice/tests/orb.test.cjs
  else
    missing "orb page in headless Chrome" "needs node and voice/.venv"
  fi
fi

# --- result ---------------------------------------------------------------------------
echo
[ ${#SKIPPED[@]} -gt 0 ] && printf 'skipped: %s\n' "${SKIPPED[@]}"
if [ ${#FAILED[@]} -gt 0 ]; then
  printf 'FAILED: %s\n' "${FAILED[@]}"
  exit 1
fi
echo "all checks passed"
