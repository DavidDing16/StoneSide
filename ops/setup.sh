#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
python3 -m venv cache/venv
source cache/venv/bin/activate
python -m pip install --disable-pip-version-check numpy==2.3.5 playwright==1.56.0 pillow==12.2.0 ziglang==0.14.1
# Zig's bundled clang and wasm linker avoid system package changes in Cloud.
cat >cache/venv/bin/clang <<'WRAPPER'
#!/bin/bash
export ZIG_GLOBAL_CACHE_DIR="$PWD/cache/zig"
exec "$(dirname "$0")/python" -m ziglang cc "$@" -target wasm32-freestanding -fno-stack-protector -fno-sanitize=all -O3
WRAPPER
chmod +x cache/venv/bin/clang
node --version
if ! command -v chromium && ! command -v google-chrome && [ -z "${STONESIDE_BROWSER:-}" ]; then
  python -m playwright install chromium
fi
python -B ops/web.py
