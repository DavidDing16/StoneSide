"""Prepare Mandarin speech for the three men. Offline unless --live is explicit.

Only fixed, checked-in lines go to the Beijing endpoint. Existing MP3s (including
the original auditions) are never overwritten. Live output goes to out/voice/men
and needs quality review before being copied into the game.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import subprocess
import time

if __package__:
    from .baixi_voice import record
else:
    from baixi_voice import record


ROOT = Path(__file__).resolve().parents[1]
MODEL = 'qwen-audio-3.1-tts-flash'
OUTPUT = ROOT / 'out/voice/men'
ROLES = {
    'yan': ('longjin_v3.1', '古代年轻儒雅公子，温润含笑，自然亲近，像和对面的人小声说话。不要念诗，不拖腔。'),
    'ye': ('longanyang_v3.1', '二十五岁活泼爽朗的攀岩教练，和搭档面对面说悄悄话，朝气明亮，语调随意亲切，不要喊。'),
    'zhou': ('longxiaocheng_v3.1', '成熟稳重的手艺人，温暖有质感的低男声。和朋友在安静的屋子里聊天，有停顿有呼吸，不要播音腔。')
}
STYLES = {
    'lan': '放松地说，轻轻收尾。', 'grin': '带点笑意，自然轻快。',
    'wink': '像是悄悄开玩笑，尾音带一点笑。', 'pout': '小声嘀咕，有点不服气，又有点好笑。',
    'think': '一边想棋一边说，停顿短而自然。', 'ponder': '像在琢磨下一手，若有所思。',
    'wow': '真心觉得意外，语调稍微抬起。', 'soft': '轻声娓娓道来，留一点呼吸。',
    'startled': '一瞬间有点吃惊，很快放松下来。'
}
DIRECTIONS = {
    'hello': '轻松欢迎第一次见面的人。', 'tap2': '像分享秘密，带点俏皮。',
    'right1': '为朋友感到欣喜，真诚夸一句。', 'wrong1': '温柔地鼓励，不要责备。',
    'bxKeep': '把棋谱收好，轻轻约好下次见。', 'wrong2': '温和地提示，留给朋友想一想。',
    'wrong3': '再来一次也没关系，放松地鼓励朋友。',
    'ko': '轻声提醒一条棋规，友好而清晰。', 'suicide': '轻声解释，不责备对方。'
}
# Use the proofread guide for words that are easily confused. Avoid imposing
# phonemes on the entire sentence so the model can keep conversational prosody.
WORDS = ('沈砚 陆野 闻舟 落子 落得 臭棋 咔哒 圈上 空白 当真 相差 踏实 分量 '
         '星位 贴目 劫材 打劫 打吃 挂角 棋子 数子 数棋 数数 数气 数一遍 两处 别处 '
         '小飞应 应手 接应 一间 二间 低夹 高夹 拆二 定式 拆边 占角 和棋 '
         '一行 行家 舍得 还给 扇子 琢磨 调弦 合奏').split()
AMBIGUOUS = set('长扳数夹应得劫粘提弹调朝')
# Keep the original performances elsewhere. These phrases need explicit word
# boundaries in the selected voices, especially 一子 and 二间高夹.
PICKUPS = {
    'yan-undo4': '落在', 'yan-bxHere': '落在', 'zhou-goFly': '落', 'zhou-bxWait': '落这',
    'yan-got2': '提一子', 'yan-night': '灯芯 挑好', 'yan-goTrapped': '还有 做活',
    'ye-ahead': '前面 加把劲', 'ye-bxFamiliar': '起步', 'ye-bxFine5': '快跟我',
    'ye-bxPoke': '这一刺', 'ye-bxRun3': '空当', 'ye-got2': '逮着', 'ye-tap10': '来一下',
    'ye-bxJGun': '拆二', 'zhou-bxFollow': '扳', 'zhou-bxJOneHighNew': '一间高夹 咱俩',
    'zhou-bxJTwoHighOften': '二间高夹', 'zhou-bxJTwoHighNew': '二间高夹 声音',
    'zhou-bxJTwoLowOften': '二间低夹', 'zhou-bxInvade': '点三三 选一边',
    'zhou-bxTrick': '二重奏', 'zhou-startL': '拘 束', 'zhou-ko': '先在 提回 下一手',
}
# Integer accounting in half-microyuan units. Beijing Flash is priced
# at 1.50 yuan per million input tokens and 12.00 per million output tokens.
YUAN = 2_000_000
RESERVE = YUAN // 5  # Hold 0.20 yuan per outstanding or unaccounted short request.


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def pronunciation(text, guide, words=()):
    syllables = guide.split()
    if len(text) != len(syllables):
        raise ValueError('Pronunciation length mismatch')
    fixed = {}
    covered = set()
    for word in list(words) + WORDS + sorted(AMBIGUOUS):
        i = text.find(word)
        indices = range(i, i + len(word))
        if i < 0 or covered.intersection(indices):
            continue
        reading = syllables[i:i+len(word)]
        if any(syllables[m.start():m.end()] != reading for m in re.finditer(word, text)):
            continue
        # A forced fifth tone can swallow the syllable in Flash. Keep neutral
        # tones natural. Give 踏实 the full reading so both sounds survive.
        if word == '踏实':
            reading = ['ta1', 'shi2']
        if any(s.endswith('5') for s in reading):
            continue
        value = ' '.join(reading)
        if not all(re.fullmatch('[a-z]+[1-5]', s) for s in value.split()):
            raise ValueError('Invalid pronunciation')
        fixed[word] = value
        covered.update(indices)
    return [{w: v} for w, v in fixed.items()]


def plan():
    guides = read(ROOT/'tools/mandarin/men.json')
    books = {k: read(ROOT/f'assets/voice/{k}.json') for k in ROLES}
    for cue in books['yan']:
        for role, (voice, direction) in ROLES.items():
            pose, text = books[role][cue]
            original, guide = guides[role][cue]
            if text != original or not 1 <= len(text) <= 60:
                raise ValueError(f'Check script for {role}/{cue}')
            body = dict(text=text, voice=voice, format='mp3', sample_rate=24000,
                        instruction=direction + DIRECTIONS.get(cue, STYLES[pose]))
            phrases = PICKUPS.get(f'{role}-{cue}', '').split()
            if phrases:
                if not all(word in text for word in phrases):
                    raise ValueError(f'Check word boundaries for {role}/{cue}')
                body['instruction'] += '说清楚每个字，一口气自然地说完，停顿要短。'
            if role == 'zhou' and cue in ('ko', 'startL', 'bxTrick'):
                body['instruction'] += '语调轻松友善，结尾不要加语气词。'
            fix = pronunciation(text, guide, phrases)
            if fix:
                body['hot_fix'] = {'pronunciation': fix}
            yield f'{role}-{cue}', dict(model=MODEL, input=body)


def charge(usage):
    incoming = usage['input_tokens']
    outgoing = usage['output_tokens']
    if not all(type(v) is int and v > 0 for v in (incoming, outgoing)):
        raise ValueError('Missing token usage')
    return 3 * incoming + 24 * outgoing


def existing(key):
    role, cue = key.split('-')
    return (ROOT/f'assets/voice/{role}/{cue}.mp3').is_file()


def make_clip(key, job):
    audio, usage = record(job, detailed=True)
    part = OUTPUT/(key+'.part')
    part.write_bytes(audio)
    units = charge(usage)
    receipt = dict(job=job, input_tokens=usage['input_tokens'], output_tokens=usage['output_tokens'],
                   sha256=sha256(audio).hexdigest())
    (OUTPUT/(key+'.json')).write_text(json.dumps(receipt, ensure_ascii=False), encoding='utf-8')
    subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-i', str(part), '-f', 'null', '-'],
                   check=True, timeout=30)
    part.replace(OUTPUT/(key+'.mp3'))
    return units


def reservations():
    # Each reservation is durable before sending. Errors never release it or
    # trigger automatic retries. A completed receipt settles to actual usage.
    total = 0
    for path in OUTPUT.rglob('*.pending'):
        receipt = path.with_suffix('.json')
        total += charge(read(receipt)) if receipt.exists() else RESERVE
    return total


def run(jobs, cap):
    with ThreadPoolExecutor(max_workers=3) as pool:
        pos = 0
        while pos < len(jobs):
            spent = reservations()
            batch = min(3, (cap - spent) // RESERVE)
            if batch <= 0:
                raise SystemExit('No room for another reservation. Stopped before the next call.')
            todo = jobs[pos:pos+batch]
            pending = []
            for key, job in todo:
                marker = OUTPUT/(key+'.pending')
                with marker.open('x') as file:
                    file.write(sha256(json.dumps(job, sort_keys=True).encode()).hexdigest())
                    file.flush()
                    os.fsync(file.fileno())
                pending.append(pool.submit(make_clip, key, job))
                time.sleep(0.42)
            for (key, _), future in zip(todo, pending):
                try:
                    if future.result() > RESERVE:
                        raise SystemExit('Usage exceeded the per-call reservation')
                except (Exception, SystemExit) as exc:
                    detail = str(exc) if isinstance(exc, SystemExit) else type(exc).__name__
                    raise SystemExit(f'{key} stopped: {detail}') from None
            pos += len(todo)
            print(f'{pos}/{len(jobs)}  {todo[-1][0]}  reserved + billed {reservations()/YUAN:.7f} yuan',
                  flush=True)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('keys', nargs='*', help='e.g. zhou-right3')
    p.add_argument('--all', action='store_true', help='all unrecorded lines')
    p.add_argument('--live', action='store_true', help='make paid requests')
    p.add_argument('--budget-fen', type=int, help='authorized cumulative budget in fen for this batch')
    args = p.parse_args()
    jobs = dict(plan())
    if bool(args.keys) == args.all or any(k not in jobs for k in args.keys):
        p.error('Choose --all or existing cue IDs')
    keys = jobs if args.all else dict.fromkeys(args.keys)
    queue = [(k, jobs[k]) for k in keys if not existing(k) and not (OUTPUT/(k+'.mp3')).exists()]
    print('planned', len(queue), 'reserved + billed', reservations()/YUAN, 'yuan', flush=True)
    if not args.live or not queue:
        return
    if not args.budget_fen or not 1 <= args.budget_fen <= 100 or not os.getenv('DASHSCOPE_API_KEY'):
        p.error('Live synthesis needs a budget of at most 100 fen and the Beijing HTTP secret')
    OUTPUT.mkdir(parents=True, exist_ok=True)
    lock = OUTPUT/'running.lock'
    with lock.open('x'):
        try:
            run(queue, args.budget_fen * (YUAN // 100))
        finally:
            lock.unlink()


if __name__ == '__main__':
    main()
