"""白汐基础配音试录。默认离线，已录音不覆盖，密钥只送往北京百炼。"""
import argparse
import base64
import json
import os
from pathlib import Path
import re
import subprocess
from urllib import request, error

ROOT = Path(__file__).resolve().parents[1]
SPEECH = 'https://dashscope.aliyuncs.com/api/v1/services/audio/tts/SpeechSynthesizer'
MODEL = 'qwen-audio-3.1-tts-plus'
VOICE = 'longanlingxin_v3.1'
OUTPUT = ROOT / 'out' / 'voice' / 'baixi'
STYLES = dict(lan='放松地说，轻轻收尾。', grin='带一点笑意，轻快自然。',
              pout='小声抱怨，有一点不服气。', think='边想边说，停顿短而自然。',
              wow='稍微意外，语调轻轻抬起，不喊叫。', wink='像是悄悄开玩笑，尾音带一点笑意。')
READINGS = {'goExtend': {'长': 'chang2'}, 'goHane': {'扳': 'ban1'},
            'count': {'数棋': 'shu3 qi2'}, 'idle1': {'数': 'shu3'},
            'hint2': {'数': 'shu3'}, 'tap9': {'数': 'shu3'}, 'multi': {'数数': 'shu3 shu5'},
            'wrong1': {'应': 'ying4'}, 'wrong2': {'应': 'ying4'}, 'goJoseki': {'应': 'ying4'},
            'goPoke': {'应手': 'ying4 shou3'}, 'hello': {'白汐': 'bai2 xi1'}}


def plan():
    book = json.loads((ROOT/'assets/voice/snow.json').read_text(encoding='utf8'))
    for cue, (pose, line) in book.items():
        if cue == 'hello2':
            continue  # already in the same voice
        direction = '和身旁的老朋友说话，亲切从容，自然口语，避免播音腔，不刻意卖萌。' + STYLES[pose]
        body = dict(text=line, voice=VOICE, format='mp3', sample_rate=24000, instruction=direction)
        if cue in ('show', 'hint'):
            body.update(rate=0.93, instruction='轻声提醒身旁的棋友，从容清晰，像分享一个小秘密，不要着急。')
        if cue == 'startB':
            body.update(rate=1.04, instruction='对刚刚落座的老朋友自然打招呼，连贯、爽快地让对方先下。')
        if cue in READINGS:
            body['hot_fix'] = dict(pronunciation=[{k: v} for k, v in READINGS[cue].items()])
        yield cue, dict(model=MODEL, input=body)


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def record(body, *, detailed=False):
    req = request.Request(SPEECH, json.dumps(body, ensure_ascii=False).encode(), {
        'Authorization': 'Bearer ' + os.environ['DASHSCOPE_API_KEY'],
        'Content-Type': 'application/json', 'X-DashScope-SSE': 'enable'})
    buf = bytearray()
    done = False
    usage = {}
    try:
        with request.build_opener(NoRedirect()).open(req, timeout=90) as stream:
            for line in stream:
                if not line.startswith(b'data:') or line[5:].strip() == b'[DONE]':
                    continue
                data = json.loads(line[5:])
                out = data.get('output') or {}
                if data.get('code'):
                    raise SystemExit('百炼合成失败 ' + safe_code(data))
                chunk = (out.get('audio') or {}).get('data')
                if chunk:
                    buf.extend(base64.b64decode(chunk, validate=True))
                done |= out.get('finish_reason') == 'stop'
                usage.update(data.get('usage') or {})
    except error.HTTPError as exc:
        try:
            code = safe_code(json.load(exc))
        except ValueError:
            code = 'HTTP error'
        raise SystemExit(f'百炼 HTTP {exc.code} {code}') from None
    if not done or not buf:
        raise SystemExit('没有收到完整 SSE 音频，已停止。')
    return buf, usage if detailed else usage.get('characters')


def safe_code(data):
    code = str(data.get('code'))
    return code if re.fullmatch(r'[\w.]{1,70}', code) else 'unknown'


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('cues', nargs='*')
    p.add_argument('--all', action='store_true')
    p.add_argument('--live', action='store_true', help='使用授权的计费 API')
    args = p.parse_args()
    jobs = dict(plan())
    keys = list(jobs) if args.all else args.cues or ['hello']
    if not all(k in jobs for k in keys):
        p.error('只接受白汐基础配音的台词编号')
    if args.live:
        if not os.environ.get('DASHSCOPE_API_KEY'):
            p.error('请在云环境配置北京百炼 HTTP 机密')
        OUTPUT.mkdir(parents=True, exist_ok=True)
    # Reserve a conservative 2 units for every character including directions.
    ledger = OUTPUT/'requests.jsonl'
    used = sum(json.loads(row)['reserve'] for row in ledger.read_text().splitlines()) if ledger.exists() else 0
    for key in keys:
        body = jobs[key]
        target = OUTPUT/(key+'.mp3')
        if target.exists():
            continue
        arg = body['input']
        reserve = 2 * (len(arg['text']) + len(arg['instruction'])) + 20
        print(key, arg['text'], flush=True)
        if not args.live:
            continue
        if used + reserve > 21000:
            raise SystemExit('达到本次授权的用量上限')
        used += reserve
        with ledger.open('a', encoding='utf8') as f:
            print(json.dumps(dict(cue=key, reserve=reserve)), file=f)
        audio, units = record(body)
        tmp = target.with_suffix('.part')
        tmp.write_bytes(audio)
        subprocess.run(['ffmpeg', '-v', 'error', '-xerror', '-i', str(tmp), '-f', 'null', '-'], check=True)
        target.with_suffix('.json').write_text(json.dumps(dict(body=body, characters=units),
                                                   ensure_ascii=False), encoding='utf8')
        tmp.replace(target)
        print(len(audio), 'bytes', units, 'characters', flush=True)


if __name__ == '__main__':
    main()
