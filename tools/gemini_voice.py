"""Optional Gemini speech auditions. Offline by default. Never edits the shipped voice pack."""
from pathlib import Path
import argparse
import base64
import binascii
import json
import os
import shutil
import subprocess
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
URL = 'https://generativelanguage.googleapis.com/v1beta/interactions'
MODEL = 'gemini-3.8-flash-tts'
DEMO = ('idle3', 'catch3', 'night', 'sharp1')
CAST = {
    'mian': ('Leda', '年轻女生，睡前和恋人下棋，声音轻，机灵爱逗人，别刻意卖萌。'),
    'run': ('Autonoe', '运动后神清气爽，直接明快，有一点不服输。'),
    'ink': ('Vindemiatrix', '安静的读书人，爱推敲，说到结尾稍稍放慢。'),
    'jazz': ('Gacrux', '成熟松弛，嗓音偏低，懂得在笑点前停半拍。'),
    'snow': ('Aoede', '温柔从容，尾音很轻，偶尔拿老朋友打趣。'),
    'claude': ('Callirrhoe', '喜欢读书的大小姐，清冷从容，偶尔忍不住轻笑。'),
    'gem': ('Zephyr', '灵动好奇，发现妙手时情不自禁地加快语速。'),
    'deep': ('Achernar', '说话温和体贴，笑意藏在话里。')
}
MOODS = {
    'grin': '有些得意，忍住笑。', 'wink': '带一点狡黠的笑意。',
    'think': '一边算棋一边说，犹豫一下。', 'pout': '小声懊恼，语气自然。',
    'wow': '先是意外，随即反应过来。', 'lan': '像平常聊天一样。'
}

def read(path):
    return json.loads(path.read_text(encoding='utf-8'))

def plan(roles, keys, voice=None):
    readings = read(ROOT / 'tools/mandarin/readings.json')
    for role in roles:
        book = read(ROOT / 'assets/voice' / (role + '.json'))
        chosen, persona = CAST[role]
        for key in (book if keys is None else dict.fromkeys(keys)):
            if key not in book:
                raise ValueError('Unknown line ' + role + '/' + key)
            mood, text = book[key]
            saved, syllables = readings[role][key]
            if saved != text or len(text) != len(syllables.split()):
                raise ValueError('Check reading ' + role + '/' + key)
            hints = '、'.join(c + '(' + s + ')' for c, s in zip(text, syllables.split())
                             if c in '好还得数行弹落调着长乐倒重角相应藏分空处卷转差只当省兴')
            style = '成年女声，标准普通话，近距离视频通话。' + persona + MOODS[mood]
            if hints:
                style += '按语境读' + hints + '，三声连读自然变调。'
            style += '只说台词，不念注音，不加旁白。'
            item = {'type': 'text', 'text': text,
                    'annotations': [{'type': 'speech_metadata', 'style': style}]}
            yield role, key, {
                'model': MODEL, 'store': False,
                'input': [{'type': 'user_input', 'content': [item]}],
                'response_format': {'type': 'audio'},
                'generation_config': {'speech_config': [{'voice': voice or chosen}]}
            }

def extract(result):
    for step in reversed(result.get('steps', [])):
        if step.get('type') != 'model_output':
            continue
        for part in reversed(step.get('content', [])):
            if part.get('type') != 'audio':
                continue
            data = base64.b64decode(part.get('data', ''), validate=True)
            if data[:4] == b'RIFF' and data[8:12] == b'WAVE' and len(data) > 44:
                return data
            raise ValueError('Expected a WAV response')
    raise ValueError('Missing audio in Gemini response')

def render(payload, key, dst):
    req = urllib.request.Request(URL, data=json.dumps(payload).encode(),
                                 headers={'Content-Type':'application/json', 'x-goog-api-key':key})
    try:
        with urllib.request.urlopen(req, timeout=100) as response:
            wav = extract(json.load(response))
    except urllib.error.HTTPError as error:
        raise SystemExit('Gemini HTTP ' + str(error.code) + ' at ' + dst.name) from None
    except (OSError, ValueError, binascii.Error):
        raise SystemExit('Connection or audio response failed at ' + dst.name) from None
    # Capture in memory so a failed conversion never leaves a finished clip.
    audio = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'wav', '-i', 'pipe:0',
                            '-map_metadata', '-1', '-ac', '1', '-ar', '24000',
                            '-b:a', '96k', '-id3v2_version', '0', '-f', 'mp3', 'pipe:1'],
                           input=wav, stdout=subprocess.PIPE, check=True).stdout
    if len(audio) < 1000:
        raise ValueError('Empty recording')
    dst.parent.mkdir(parents=True, exist_ok=True)
    with dst.open('xb') as f:
        f.write(audio)

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('actors', nargs='*', help='Role IDs, default mian')
    selection = p.add_mutually_exclusive_group()
    selection.add_argument('--keys', nargs='+', help='Line IDs')
    selection.add_argument('--all', action='store_true', help='All lines for selected roles, or the whole cast')
    p.add_argument('--voice', help='Override prebuilt speaker for one role')
    p.add_argument('--live', action='store_true', help='Use Gemini API. Charges may apply.')
    args = p.parse_args()
    roles = list(dict.fromkeys(args.actors or (CAST if args.all else ['mian'])))
    if not set(roles) <= CAST.keys() or args.voice and len(roles) != 1:
        p.error('Check role names. --voice is only for a single role.')
    try:
        jobs = list(plan(roles, None if args.all else args.keys or DEMO, args.voice))
    except ValueError as error:
        p.error(str(error))
    key = os.getenv('GEMINI_API_KEY')
    if args.live and not (key and shutil.which('ffmpeg')):
        p.error('Live mode requires GEMINI_API_KEY and ffmpeg.')
    print(MODEL, len(jobs), 'clips', 'LIVE' if args.live else 'DRY RUN')
    for role, code, payload in jobs:
        speaker = payload['generation_config']['speech_config'][0]['voice']
        if not speaker.isascii() or not speaker.replace('_', '').replace('-', '').isalnum():
            p.error('Invalid voice ID')
        dst = ROOT / 'out/gemini' / speaker / role / (code + '.mp3')
        if len(jobs) <= 12 or args.live:
            print(role, code, speaker, 'skip' if dst.exists() else 'new', flush=True)
        if args.live and not dst.exists():
            render(payload, key, dst)

if __name__ == '__main__':
    main()
