#!/usr/bin/env bash
# Runs every check in the order the test ladder requires: static checks first, then unit, then integration.
# Stops at the first failing stage so a cheap failure never costs an expensive run.
set -euo pipefail
cd "$(dirname "$0")/.."

run_stage() {
  local name="$1"; shift
  echo "==> ${name}"
  "$@"
}

# Build first: integration tests import the built package by name, so they need dist/.
run_stage "build" npm run build
run_stage "typecheck (source and tests)" npm run typecheck
run_stage "lint" npm run lint
run_stage "unit tests" npm run test:unit
run_stage "integration tests" npm run test:integration
echo "==> validate: all stages passed"
