"""Check the published table using only the Python standard library.

No game corpus, engine, private annotation or credentials are needed.
The CSV uses rounded values. Categories were assigned before rounding.
"""
import argparse
import csv
import math
from collections import Counter
from pathlib import Path
from statistics import median
import re

SEARCHES = ('short_a', 'short_b', 'deeper', 'native')
NAMES = ('B10 48 A', 'B10 48 B', 'B10 192', 'B18 48')
STEPS = ('before', 'played', 'replied')
LABELS = ('major', 'loss', 'other', 'top', 'skip')


def read(path):
    with path.open(encoding='utf8', newline='') as stream:
        raw = list(csv.DictReader(stream))
    assert len(raw) == len({g['game'] for g in raw})
    assert 8 <= len(raw) <= 96 and not len(raw) % 8
    for g in raw:
        assert len(g) == 38 and None not in g
        match = r'9k-[0-9a-f]{12}' if g['source'] == 'fox9k' else r'(Hon|Kis|Mei)-[0-9]{4}-[0-9]+'
        assert re.fullmatch(match, g['game'])
        turn = int(g['ply'])
        assert g['player'] == ('black' if turn % 2 else 'white')
        assert 31 <= turn <= 80 or 101 <= turn <= 150
        for key in ('played', 'reply'):
            assert re.fullmatch(r'[A-HJ-T](?:[1-9]|1[0-9])', g[key])
        for run, visits in zip(SEARCHES, (48, 48, 192, 48)):
            assert grade(g, run) in LABELS
            seen = g[run + '_played_visits']
            assert seen == 'NA' or 1 <= int(seen) <= visits
            if grade(g, run) == 'top':
                assert seen != 'NA' and int(seen) >= 3
            for moment in STEPS:
                assert 0 <= float(g[f'{run}_win_{moment}']) <= 100
                assert math.isfinite(float(g[f'{run}_lead_{moment}']))
    for start in range(0, len(raw), 8):
        mask = {(g['source'],g['player'],int(g['ply']) > 100) for g in raw[start:start+8]}
        assert mask == {(s,c,t) for s in ('cwi','fox9k') for c in ('white','black') for t in (True,False)}
    return raw


def grade(g,run):
    return g[run + '_grade']


def prompt(g,run):
    return grade(g,run) in ('loss','major')


def movement(g,run):
    return float(g[run + '_lead_before']) - float(g[run + '_lead_replied'])


def extreme(g,run):
    estimates = [float(g[f'{run}_win_{step}']) for step in STEPS]
    return 1 if min(estimates) >= 95 else -1 if max(estimates) <= 5 else 0


def report(games):
    n = len(games)
    by_count = Counter(sum(prompt(g,s) for s in SEARCHES) for g in games)
    tops = Counter(sum(grade(g,s)=='top' for s in SEARCHES) for g in games)
    agree = sum(len({grade(g,s) for s in SEARCHES}) == 1 for g in games)
    print(f'共 {n} 手，至少一次提醒 {n-by_count[0]} 手，四轮都提醒 {by_count[4]} 手，有分歧 {n-by_count[0]-by_count[4]} 手。')
    print('按 0 至 4 轮提醒分组',*[by_count[i] for i in range(5)])
    print('获标前三至少一次',n-tops[0],'四轮都是',tops[4],'五分类完全一致',agree)
    print('全部跳过',sum(all(grade(g,s)=='skip' for s in SEARCHES) for g in games))
    print('搜索　　　 大幅 再摆 未提示 前三 跳过')
    for run,label in zip(SEARCHES,NAMES):
        counts = Counter(grade(g,run) for g in games)
        print(label.ljust(10),*[f'{counts[c]:3d}' for c in LABELS])
    first = SEARCHES[0]
    flagged = [g for g in games if prompt(g,first)]
    print(f'以第一轮 {len(flagged)} 手提醒为基准，新增以其余 {n-len(flagged)} 手为基准。')
    for run,label in zip(SEARCHES[1:],NAMES[1:]):
        keep = sum(prompt(g,run) for g in flagged)
        skips = sum(grade(g,run)=='skip' for g in flagged)
        missing = len(flagged)-keep-skips
        new = sum(not prompt(g,first) and prompt(g,run) for g in games)
        difference = [abs(movement(g,first)-movement(g,run)) for g in games]
        print(label,'仍提醒',keep,'未提醒',missing,'跳过',skips,'新增',new,
              '目差变化的偏移中位数',round(median(difference),2),'偏移超过两目',sum(d>2 for d in difference))
    print('探索性统计　提醒中三个时点胜率都很高或都很低的棋')
    for run,label in zip(SEARCHES,NAMES):
        noted = [g for g in games if prompt(g,run)]
        quiet = [g for g in noted if extreme(g,run)]
        ahead = sum(extreme(g,run)>0 for g in quiet)
        same = sum(all(extreme(g,s)==extreme(g,run) for s in SEARCHES) for g in quiet)
        print(label,'领先',ahead,'落后',len(quiet)-ahead,'四轮同一端',same,'其余提醒',len(noted)-len(quiet))


if __name__ == '__main__':
    parse = argparse.ArgumentParser(description=__doc__)
    parse.add_argument('file',nargs='?',type=Path)
    file = parse.parse_args().file
    sample = read(file or Path(__file__).with_name('results.csv'))
    if file is None:
        assert len(sample)==96, 'Incomplete published table'
    for group,label in ((None,'整体'),('cwi','职业'),('fox9k','野狐九级')):
        print('——',label,'——')
        report([g for g in sample if not group or g['source']==group])
