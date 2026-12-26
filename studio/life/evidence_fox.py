"""Optional survey of the original 9k archive. Print counts only, never raw SGFs."""
import hashlib
from pathlib import Path
import re

import libarchive

source = Path(__file__).resolve().parents[2] / '.proof/chase/9k2.7z.001'
digest = '38b6976599f31c51a139562c92226420bd6c7ee400db99b6f2f004ac0c87ac49'
if hashlib.sha256(source.read_bytes()).hexdigest() != digest:
    raise SystemExit('Archive differs from the study sample.')
games = candidates = 0
marker = re.compile(rb'(?:TB|TW)\s*\[')
with libarchive.file_reader(str(source)) as records:
    for entry in records:
        if not entry.isfile:
            continue
        data = b''.join(entry.get_blocks())
        if b'(;' in data:
            games += 1
            if marker.search(data):
                candidates += 1
print('Fox 9k, SGF entries', games, 'possible territory tags', candidates)
assert (games, candidates) == (172704, 0)
