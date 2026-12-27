#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source cache/venv/bin/activate
export STONESIDE_BROWSER=${STONESIDE_BROWSER:-$(command -v chromium || command -v google-chrome || python -c 'from playwright.sync_api import sync_playwright; print(sync_playwright().start().chromium.executable_path)')}
site=out/cloud/site
for f in tests/*.cjs tests/*.mjs; do
  echo "$f"
  case "$f" in
    */cast-assets.cjs|*/baixi-eval.cjs|*/baixi-home.cjs|*/human_prefetch.cjs|*/qin.cjs|*/community.mjs) node "$f" "$site";;
    *) node "$f";;
  esac
done
node studio/baixi/test.cjs
node studio/joseki/test.cjs
python -B studio/recheck/counts.py
for f in discovery engine_test gpt_voice_test pronunciation mobile-board; do
  python -B "tests/$f.py"
done
python -B tools/build.py
python -B ops/offline.py
for f in mobile-colors joseki-ui trio album-ui school-ui classroom i18n-ui; do
  python -B "tests/$f.py" "$site"
done
python -B studio/life/ui.py "$site"
python -B ops/play.py "$site"
