#!/bin/sh
set -eu

if command -v node >/dev/null 2>&1 && command -v pnpm >/dev/null 2>&1; then
  :
else
  runtime_dependencies="${CODEX_RUNTIME_DEPENDENCIES:-${HOME}/.cache/codex-runtimes/codex-primary-runtime/dependencies}"
  runtime_node_dir="${runtime_dependencies}/node/bin"
  runtime_tools_dir="${runtime_dependencies}/bin/fallback"

  if [ ! -x "${runtime_node_dir}/node" ] || [ ! -x "${runtime_tools_dir}/pnpm" ]; then
    printf '%s\n' \
      "Node.js와 pnpm을 찾을 수 없습니다." \
      "macOS에서는 'brew install node pnpm'으로 설치한 뒤 다시 실행해 주세요." >&2
    exit 1
  fi

  export PATH="${runtime_node_dir}:${runtime_tools_dir}:${PATH}"
fi

if [ ! -d node_modules ]; then
  pnpm install --frozen-lockfile
fi

exec pnpm dev

