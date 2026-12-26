#!/usr/bin/env bash
# The tests a change on this branch can break (.manager.toml test_affected). CI still runs all of them.
# The web suite takes about 10 s, so it always runs. The Python suite takes about 70 s: when every changed file is web code or
# docs, only the tests that read those run. Any path not named below runs everything.
#   scripts/test-affected.sh            run them
#   scripts/test-affected.sh --python   print "all" or "readers": takes changed paths on stdin
#   scripts/test-affected.sh --readers  list the Python tests that read web code or docs
set -euo pipefail
cd "$(dirname "$0")/.."

python_scope() {
  local path
  while IFS= read -r path; do
    case "$path" in
      '') ;;
      footsteps-web/public/*) echo all; return ;;          # the generators' output, which Python tests read back
      docs/*.md | README.md | AGENTS.md | footsteps-web/AGENTS.md) ;;
      footsteps-web/*.ts | footsteps-web/*.tsx | footsteps-web/*.css) ;;
      *) echo all; return ;;
    esac
  done
  echo readers
}

# Found by searching, so a new test that reads a .ts file or a doc joins by itself.
readers() { grep -lE '\.tsx?["'"'"']|\.md["'"'"']' footstep-generator/tests/test_*.py; }

if [ "${1:-}" = --python ]; then python_scope; exit; fi
if [ "${1:-}" = --readers ]; then readers; exit; fi

base=$(git merge-base HEAD main 2>/dev/null || true)
if [ -n "$base" ]; then
  scope=$( { git diff --name-only "$base"; git ls-files --others --exclude-standard; } | sort -u | python_scope)
else
  scope=all
fi

export POETRY_VIRTUALENVS_IN_PROJECT=true
if [ "$scope" = all ]; then
  echo "== Python tests: all"
  poetry run pytest -q footstep-generator/tests
else
  echo "== Python tests: only those that read web code or docs"
  # shellcheck disable=SC2046  # one word per file
  poetry run pytest -q $(readers)
fi
echo "== web tests"
pnpm --dir footsteps-web test --ci --maxWorkers=4
