#!/usr/bin/env bash
# Only a protected deployment job may run this script. No database writes.
set -euo pipefail
mode=$1
dir=$(mktemp -d)
cp -R out/cloud/site "$dir/site"
case "$mode:$GITHUB_REF" in
  preview:refs/heads/dev/cloud-migration)
    branch=dev-cloud-migration
    printf "/*\n  Content-Security-Policy: connect-src 'self'\n  X-Robots-Tag: noindex\n" >"$dir/site/_headers"
    ;;
  primary:refs/heads/main)
    [[ "$ENABLE_PRODUCTION" == true ]]
    branch=main
    cp -R cloudflare/functions "$dir/"
    cp cloudflare/_routes.json "$dir/site/"
    ;;
  *) exit 1 ;;
esac
test ! -e "$dir/site/_worker.js"
cd "$dir"
# Refuse to create a project, deploy to an unexpected branch or rebind a database.
python3 - "$mode" <<'PY'
import json, os, re, sys, urllib.request, urllib.error
from pathlib import Path
account = os.environ["CLOUDFLARE_ACCOUNT_ID"]
if not re.fullmatch("[a-f0-9]{32}", account):
    sys.exit("::error::Check CLOUDFLARE_ACCOUNT_ID in the deployment environment")
if not os.environ.get("CLOUDFLARE_API_TOKEN"):
    sys.exit("::error::Missing CLOUDFLARE_API_TOKEN in the deployment environment")
request = urllib.request.Request(f"https://api.cloudflare.com/client/v4/accounts/{account}/pages/projects/stoneside",
    headers={"Authorization": "Bearer " + os.environ["CLOUDFLARE_API_TOKEN"]})
try:
    with urllib.request.urlopen(request, timeout=30) as response:
        project = json.load(response)["result"]
except urllib.error.HTTPError as e:
    print(f"::error::Cloudflare Pages project lookup returned HTTP {e.code}")
    sys.exit(1)
assert project["production_branch"] == "main" and project["subdomain"] == "stoneside.pages.dev"
if sys.argv[1] == "primary":
    binding = project["deployment_configs"]["production"]["d1_databases"]["FEEDBACK"]["id"]
    assert re.fullmatch("[0-9a-f-]{36}", binding)
    config = Path(os.environ["GITHUB_WORKSPACE"], "cloudflare/wrangler.toml").read_text()
    assert config.count("YOUR_D1_DATABASE_ID") == 1
    Path("wrangler.toml").write_text(config.replace("YOUR_D1_DATABASE_ID", binding))
PY
export WRANGLER_OUTPUT_FILE_PATH="$dir/result.jsonl"
"$RUNNER_TEMP/cf/node_modules/.bin/wrangler" pages deploy ./site --project-name stoneside --branch "$branch" --commit-hash "$GITHUB_SHA" --commit-message "StoneSide $GITHUB_SHA"
url=$(jq -er 'select(.type=="pages-deploy") | .url' result.jsonl)
[[ "$url" =~ ^https://[a-z0-9-]+\.stoneside\.pages\.dev/?$ ]]
echo "url=$url" >> "$GITHUB_OUTPUT"
echo "StoneSide $mode · $url" >> "$GITHUB_STEP_SUMMARY"
