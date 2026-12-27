"""Read-only deployment probes. Compare against the actual CI build."""
import hashlib
import os
import re
import sys
from pathlib import Path
from urllib.request import urlopen

def report_failure(kind, exc, tb):
    print(f"::warning::Verification failed: {kind.__name__} {str(exc).partition(chr(10))[0][:200]}")
    sys.__excepthook__(kind, exc, tb)

sys.excepthook = report_failure

site = Path(sys.argv[1])
url = sys.argv[2].rstrip("/") + "/"
mode = sys.argv[3]
assert mode in ("preview", "primary", "backup", "local")


# Public Pages deployments are verified in the browser that serves players.
# Leave page scripts disabled so this probe cannot send usage or feedback.
browser = None
if url.startswith("https://") or os.getenv("STONESIDE_VERIFY_BROWSER"):
    from playwright.sync_api import sync_playwright
    pw = sync_playwright().start()
    browser = pw.chromium.launch(executable_path=os.getenv("STONESIDE_BROWSER"))
    page = browser.new_page(java_script_enabled=False)
    home = page.goto(url, timeout=60000)
    assert home.ok and page.url.rstrip("/") == url.rstrip("/"), home.status


def get(path):
    local = (site / path).read_bytes()
    if browser:
        if path == "index.html":
            digest = hashlib.sha256(home.body()).hexdigest()
            policy = home.headers.get("content-security-policy", "")
        else:
            digest = page.evaluate("""async path => {
                const r = await fetch(path)
                if (!r.ok) throw Error(path + " HTTP " + r.status)
                const hash = await crypto.subtle.digest("SHA-256", await r.arrayBuffer())
                return Array.from(new Uint8Array(hash), x => x.toString(16).padStart(2,'0')).join('')
            }""", path)
    else:
        with urlopen(url + path, timeout=60) as response:
            digest = hashlib.sha256(response.read()).hexdigest()
            policy = response.headers.get("Content-Security-Policy", "")
    if mode == "preview" and path == "index.html":
        assert "connect-src 'self'" in policy, policy
    assert digest == hashlib.sha256(local).hexdigest(), path
    return local


index = get("index.html").decode()
version = re.search(r"const releaseVersion='(v\d+\.\d+\.\d+)'", index)[1]
assert version in Path("web/stage.js").read_text(encoding="utf8")
for pattern in (r'assets/art/[^"]+?\.webp', r'assets/voice/[^"]+?\.mp3', r'assets/sound/[^"]+?\.mp3'):
    get(re.search(pattern, index)[0])
for asset in re.findall(r'(?:href|src)="(assets/(?:ui|i18n)/[a-z]+\.[a-f0-9]{12}\.(?:css|js))"', index):
    get(asset)
for path in sorted((site / "human").iterdir()):
    data = get("human/" + path.name)
    assert hashlib.sha256(data).hexdigest()[:16] == path.name.split(".")[1]
assert sum(p.stat().st_size for p in (site / "human").glob("rank.*.dat")) == 52584194
get("g170b10.dat")
get("StoneSide-Helper-x64.exe")
if mode == "primary":
    for endpoint in ("feedback", "usage", "feedback-count"):
        response = page.request.get(url + "api/" + endpoint, headers={"Origin": url[:-1]})
        assert response.status == 405, (endpoint, response.status)
if browser:
    browser.close()
    pw.stop()
print(mode, version, "resources and checksums OK")
