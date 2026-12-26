"""Prepare a local anonymous CWI sample. No extraction of paths or player data."""
import argparse
import hashlib
from pathlib import Path
import re
import shutil
import tarfile
from urllib.request import urlopen

DEST = Path(__file__).resolve().parents[2] / '.proof/tesuji'
URL = 'https://homepages.cwi.nl/~aeb/go/games/games.tgz'
DIGEST = '4270f4993433ca82af304150caa286185715fc13c54f822d47bc9723bb12d1ef'
EXCLUDE = re.compile(rb'\b(?:AB|AW|AE|PL)\[|\bHA\[(?!0\])|\bSZ\[(?!19\])|\bGM\[(?!1\])')
MOVES = re.compile(rb'(?:\s*;[BW]\[(?:[a-s]{2}|tt)?\])+\s*\)\s*')


def prepare(path):
    ids = set()
    files = candidates = 0
    out = DEST / 'cwi.txt'
    with tarfile.open(path, 'r|gz') as archive, out.open('wb') as sink:
        for item in archive:
            if not item.isfile() or not item.name.lower().endswith('.sgf'):
                continue
            files += 1
            if item.size > 65536:
                continue
            sgf = archive.extractfile(item).read().strip()
            boundary = sgf.find(b';', 2)
            if not sgf.startswith(b'(;') or boundary < 2 or EXCLUDE.search(sgf[:boundary]):
                continue
            body = sgf[boundary:]
            if not MOVES.fullmatch(body):
                continue
            candidates += 1
            # A pass written "tt" and a pass written "" are the same move.
            clean = re.sub(rb'\s+', b'', body).replace(b'[tt]', b'[]')
            digest = hashlib.sha256(clean).digest()
            if digest not in ids:
                ids.add(digest)
                sink.write(b'(;' + clean + b'\n')
    print('SGFs', files, 'plain candidates', candidates, 'unique move sequences', len(ids))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--fetch', action='store_true', help='download the public CWI tarball if missing')
    args = parser.parse_args()
    DEST.mkdir(exist_ok=True, parents=True)
    path = DEST / 'cwi.tgz'
    if args.fetch and not path.is_file():
        tmp = path.with_suffix('.part')
        with urlopen(URL, timeout=120) as source, tmp.open('wb') as target:
            shutil.copyfileobj(source, target)
        tmp.replace(path)
    if not path.is_file():
        parser.error('missing cwi.tgz, run with --fetch')
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    print('archive SHA-256', digest)
    if digest != DIGEST:
        print('CWI archive changed. Report new counts separately.')
    prepare(path)
