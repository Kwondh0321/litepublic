#!/bin/sh
set -eu

runtime_dependencies="${CODEX_RUNTIME_DEPENDENCIES:-${HOME}/.cache/codex-runtimes/codex-primary-runtime/dependencies}"
runtime_node="${runtime_dependencies}/node/bin/node"
runtime_pnpm="${runtime_dependencies}/node/node_modules/pnpm/bin/pnpm.mjs"

if [ -x "${runtime_node}" ] && [ -f "${runtime_pnpm}" ]; then
  export PATH="${runtime_dependencies}/node/bin:${PATH}"
  run_pnpm() {
    pnpm_config_pm_on_fail=ignore "${runtime_node}" "${runtime_pnpm}" "$@"
  }
else
  if ! command -v node >/dev/null 2>&1 || ! command -v pnpm >/dev/null 2>&1; then
    printf '%s\n' \
      "Node.js와 pnpm을 찾을 수 없습니다." \
      "macOS에서는 'brew install node pnpm'으로 설치한 뒤 다시 실행해 주세요." >&2
    exit 1
  fi

  run_pnpm() {
    pnpm_config_pm_on_fail=ignore pnpm "$@"
  }
fi

if [ ! -d node_modules ]; then
  run_pnpm install --frozen-lockfile
fi

run_pnpm dev
