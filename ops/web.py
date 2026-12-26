"""Build only the browser distribution on Linux. Reuse the released Windows helper."""
import hashlib
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "tools"))
from package import build, fetch, deps

cache = root / "cache"
release = "fd94134bcae815feebff6dbcc5526c764447da7a"
helper = "StoneSide-Helper-x64.exe"


def published(name, filename, sha):
    path = cache / name
    if not path.exists():
        # Immutable v0.5.0 mirror, including the model sometimes blocked upstream.
        base = "https://raw.githubusercontent.com/DavidDing16/StoneSide"
        with tempfile.TemporaryDirectory(dir=cache) as tmp:
            download = Path(tmp) / name
            subprocess.run(["curl", "-fsSL", "--retry", "3", f"{base}/{release}/{filename}",
                            "-o", download], check=True)
            if hashlib.sha256(download.read_bytes()).hexdigest() != sha:
                raise ValueError(filename)
            shutil.copyfile(download, path)
    if hashlib.sha256(path.read_bytes()).hexdigest() != sha:
        raise ValueError("SHA-256 mismatch: " + name)
    return path


if __name__ == "__main__":
    cache.mkdir(exist_ok=True)
    base = published("g170b10.txt.gz", "g170b10.dat", deps["g170b10.txt.gz"][1])
    if "--base-only" in sys.argv:
        sys.exit()
    exe = published(helper, helper, "1baf71e0e6dce1208ac90b87caa02d7fdcd4eb45d265db80fa3ea82504ea3b46")
    model = fetch(cache, "human.bin.gz")
    out = root / "out"
    out.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out) as tmp:
        site = Path(tmp) / "site"
        # Temporary kernel include paths make the two 423 MiB objects unique per build.
        os.environ["ZIG_GLOBAL_CACHE_DIR"] = str(Path(tmp) / "zig")
        build(site / "index.html", online=True, human_model=model)
        assert (site / "index.html").stat().st_size < 500000, "Web entry point exceeds release budget"
        shutil.copyfile(base, site / "g170b10.dat")
        shutil.copyfile(exe, site / helper)
        shutil.copyfile(root / "LICENSE", site / "LICENSE.txt")
        shutil.copytree(root / "legal", site / "legal")
        (site / ".nojekyll").touch()
        dest = out / "cloud"
        if dest.exists():
            if not (dest / ".generated").is_file():
                raise FileExistsError(dest)
            dest.rename(Path(tmp) / "old")
        dest.mkdir()
        (dest / ".generated").touch()
        site.rename(dest / "site")
