#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
NODE_BIN="${NODE_BIN:-/Users/mima1234/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node}"

if [ ! -x "$NODE_BIN" ]; then
  NODE_BIN="$(command -v node || true)"
fi

if [ -z "$NODE_BIN" ] || [ ! -x "$NODE_BIN" ]; then
  echo "找不到 Node.js。请安装 Node.js 18+，或设置 NODE_BIN。"
  exit 1
fi

cd "$ROOT_DIR"
"$NODE_BIN" server.js
