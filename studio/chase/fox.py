"""Optional 9k study. Never extract files, player details or SGFs into the repository."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess

import libarchive

ROOT = Path(__file__).resolve().parents[2] / '.proof' / 'chase'
URL = 'https://raw.githubusercontent.com/featurecat/go-dataset/master/9k/9k2.7z.001'
DIGEST = '38b6976599f31c51a139562c92226420bd6c7ee400db99b6f2f004ac0c87ac49'
SAMPLE = 2000


def positions(data):
    if not data.startswith(b'(;'):
        return
    head, _, body = data[2:].strip().partition(b';')
    for key in ('BR[9级]', 'WR[9级]', 'DT[2019-', 'HA[0]', 'SZ[19]'):
        if key.encode() not in head:
            return
    if re.search(rb'\b(?:AB|AW|AE|PL)\[', head) or not re.search(rb'\bRE\[[BW]\+(?:R|[0-9.]+)\]', head):
        return
    if not re.fullmatch(rb'(?:\s*;[BW]\[(?:[a-s]{2}|tt)?\])+\s*\)', b';' + body):
        return
    turns = re.findall(rb'([BW])\[([a-t]*)\]', body)
    if not 100 <= len(turns) <= 1200 or any(c != (b'W' if i % 2 else b'B') for i, (c, _) in enumerate(turns)):
        return
    sig = hashlib.sha256(b''.join(c + b'[' + xy + b']' for c, xy in turns)).hexdigest()
    moves = [-1 if v in (b'', b'tt') else v[0] - 97 + 19 * (v[1] - 97) for _, v in turns]
    return sig, moves


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--fetch', action='store_true')
    parser.add_argument('--stairs', action='store_true', help='additional cases beyond the evaluation sample')
    args = parser.parse_args()
    ROOT.mkdir(exist_ok=True, parents=True)
    archive = ROOT / '9k2.7z.001'
    if args.fetch and not archive.exists():
        subprocess.run(['curl', '-q', '-fsSL', '--max-time', '180', '--retry', '2',
                        URL, '-o', str(archive)], check=True)
    if hashlib.sha256(archive.read_bytes()).hexdigest() != DIGEST:
        raise SystemExit('The 9k archive differs from the reference file.')
    unique = {}
    with libarchive.file_reader(str(archive)) as records:
        for entry in records:
            if not entry.isfile or not entry.size or entry.size > 16384:
                continue
            result = positions(b''.join(entry.get_blocks()))
            if result:
                sig, moves = result
                unique[sig] = bytes(json.dumps(moves, separators=(',', ':')), 'ascii')
    if len(unique) < SAMPLE:
        raise SystemExit(f'Only {len(unique)} eligible games')
    out = ROOT / 'fox9k.jsonl'
    with out.open('wb') as f:
        for sig in sorted(unique)[:SAMPLE]:
            f.write(b'{"sig":"' + sig.encode() + b'","moves":' + unique[sig] + b'}\n')
    print(len(unique), 'eligible unique games,', SAMPLE, 'selected, SHA-256', hashlib.sha256(out.read_bytes()).hexdigest())
    if args.stairs:
        # Selection by geometry is for examples only. It must not affect the
        # estimate from the fixed 2,000-game sample or the held-out half.
        extra = ROOT / 'stairs.jsonl'
        candidates = 0
        with extra.open('wb') as f:
            for sig in sorted(unique)[SAMPLE:]:
                m = json.loads(unique[sig])
                # Every staircase reported by Chase has consecutive extensions
                # by the same player turning a corner somewhere along the way.
                if not any((abs(m[i] - m[i + 2]), abs(m[i + 2] - m[i + 4])) in ((1, 19), (19, 1))
                           for i in range(1, len(m) - 5)):
                    continue
                candidates += 1
                f.write(b'{"sig":"' + sig.encode() + b'","moves":' + unique[sig] + b'}\n')
        print(candidates, 'extra cases, SHA-256', hashlib.sha256(extra.read_bytes()).hexdigest())


if __name__ == '__main__':
    main()
