"""Take a disjoint, reproducible convenience sample. No engine inference."""
from pathlib import Path
import json
import random
import re
import subprocess

root = Path(__file__).resolve().parents[2]
proof = root / '.proof'
studio = root.parent / '制作室'
seed = [x['moves'] for x in json.loads((proof / 'replay03/sample.json').read_bytes())]
seed.extend(m for g in json.loads((studio / '0.3/白汐/失误校准/games.json').read_bytes()) for m in g)
seen = {tuple(m[:60]) for m in seed}
out = []
for rank in range(1, 10):
    path = studio / '发布工具/fox' / f'{rank}d2.7z.001'
    with subprocess.Popen(['7z', 'x', '-so', '-mmt=1', str(path)], stdout=subprocess.PIPE,
                          stderr=subprocess.DEVNULL) as p:
        try:
            raw = p.stdout.read(3 * 1024**2)
        finally:
            if p.poll() is None:
                p.kill()
    pool = []
    for g in raw.split(b'(;')[1:-1]:
        if not all(tag in g for tag in [f'BR[{rank}段]'.encode(), f'WR[{rank}段]'.encode(), b'HA[0]', b'SZ[19]']):
            continue
        if re.search(br'(?:AB|AW|AE|PL)\[|\(\s*;|;[BW]\[(tt)?\]', g):
            continue
        moves = re.findall(br';([BW])\[([a-s])([a-s])\]', g)
        if len(moves) < 100 or any(c != b'BW'[i%2:i%2+1] for i,(c,x,y) in enumerate(moves)):
            continue
        ms = [(y[0]-97)*19+x[0]-97 for c,x,y in moves[:100]]
        key = tuple(ms[:60])
        if key not in seen:
            seen.add(key)
            pool.append(ms)
    print(rank, len(pool), flush=True)
    for n,m in enumerate(random.Random(7240+rank).sample(pool, 100)):
        out.append(dict(id=f'{rank}D-{n+1:03}', group=f'野狐 {rank}D', moves=m))
(proof / 'joseki').mkdir(exist_ok=True)
(proof / 'joseki/fox.json').write_text(json.dumps(out, ensure_ascii=False),encoding='utf-8')
