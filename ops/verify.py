"""Read-only deployment probes. Compare against the actual CI build."""
import hashlib
import re
import sys
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

site = Path(sys.argv[1])
url = sys.argv[2].rstrip("/") + "/"
mode = sys.argv[3]
assert mode in ("preview", "primary", "backup", "local")


def get(path):
    with urlopen(url + path, timeout=60) as response:
        data = response.read()
        if mode == "preview" and path == "index.html":
            assert "connect-src 'self'" in response.headers.get("Content-Security-Policy", "")
    local = (site / path).read_bytes()
    assert hashlib.sha256(data).digest() == hashlib.sha256(local).digest(), path
    return data


index = get("index.html").decode()
version = re.search(r"const releaseVersion='(v\d+\.\d+\.\d+)'", index)[1]
assert version in Path("web/stage.js").read_text(encoding="utf8")
for pattern in (r'assets/art/[^"]+?\.webp', r'assets/voice/[^"]+?\.mp3', r'assets/sound/[^"]+?\.mp3'):
    get(re.search(pattern, index)[0])
for path in sorted((site / "human").iterdir()):
    data = get("human/" + path.name)
    assert hashlib.sha256(data).hexdigest()[:16] == path.name.split(".")[1]
assert sum(p.stat().st_size for p in (site / "human").glob("rank.*.dat")) == 52584194
get("g170b10.dat")
get("StoneSide-Helper-x64.exe")
if mode == "primary":
    for endpoint in ("feedback", "usage", "feedback-count"):
        try:
            urlopen(Request(url + "api/" + endpoint, headers={"Origin": url[:-1]}), timeout=20)
        except HTTPError as err:
            assert err.code == 405, (endpoint, err.code)
        else:
            raise RuntimeError("Expected method guard: " + endpoint)
print(mode, version, "resources and checksums OK")
