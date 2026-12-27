"""Check the delivered script, Mandarin guides, recordings and optional cloud request format."""
from pathlib import Path
import base64
import csv
import hashlib
import io
import json
from tempfile import TemporaryDirectory
from unittest.mock import patch
import sys
import unittest
import wave

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from gemini_voice import CAST, plan, extract, read
import men_voice

class Pronunciation(unittest.TestCase):
    def test_all_lines(self):
        voice = ROOT / 'assets/voice'
        guides = ROOT / 'tools/mandarin'
        readings = read(guides / 'readings.json')
        cast = read(voice / 'cast.json')
        mapping = read(guides / 'sound.json')
        studio = read(guides / 'contours.json')
        self.assertEqual(readings.keys(), cast.keys())
        self.assertEqual(CAST.keys(), cast.keys())
        self.assertLessEqual(studio.keys(), cast.keys())
        total = hao = 0
        for role in cast:
            book = read(voice / (role + '.json'))
            self.assertEqual(book.keys(), readings[role].keys())
            self.assertEqual(book.keys(), {f.stem for f in (voice / role).glob('*.mp3')})
            for key, (_, text) in book.items():
                with self.subTest(role=role, key=key):
                    total += 1
                    sentence, syllables = readings[role][key]
                    units = syllables.split()
                    self.assertEqual(sentence, text)
                    self.assertEqual(len(text), len(units))
                    self.assertGreater((voice / role / (key + '.mp3')).stat().st_size, 1000)
                    for c, unit in zip(text, units):
                        if c in '，。！？…、：；':
                            self.assertEqual(c, unit)
                        elif unit == 'r5':
                            self.assertEqual(c, '儿')
                        else:
                            self.assertIn(unit[-1], '12345')
                            self.assertIn(unit[:-1], mapping)
                        if c == '好':
                            self.assertEqual(unit, 'hao3')
                            hao += 1
                        if c == '长' and key == 'goExtend':
                            self.assertEqual(unit,'chang2')
                        if c == '长' and '长高' in text:
                            self.assertEqual(unit,'zhang3')
                    for word, reading in [('落子', 'luo4 zi3'), ('礼数', 'li3 shu4'),
                                          ('数子', 'shu3 zi3'), ('还给我', 'huan2 gei3 wo3'),
                                          ('弹错', 'tan2 cuo4'), ('调暗', 'tiao2 an4'),
                                          ('一行', 'yi4 hang2'), ('不行', 'bu4 xing2'),
                                          ('那行', 'na4 hang2'), ('步调','bu4 diao4')]:
                        i = text.find(word)
                        if i >= 0:
                            self.assertEqual(units[i:i+len(word)], reading.split())
            for key, (text, start, end) in studio.get(role, {}).items():
                self.assertEqual(text, book[key][1])
                self.assertTrue(0 <= start < end)
        print(total, 'clips,', hao, 'hao3,', sum(map(len, studio.values())), 'pitch adjustments')

    def test_pilots(self):
        voice = ROOT / 'assets/voice'
        guides = read(ROOT/'tools/mandarin/men.json')
        pilots = read(voice/'pilots.json')
        self.assertEqual(set(pilots), {'yan','ye','zhou'})
        self.assertEqual(guides.keys(), pilots.keys())
        for role, cues in pilots.items():
            self.assertEqual(cues,['hello','tap2','right1','wrong1','bxKeep'])
            book = read(voice / (role+'.json'))
            self.assertTrue(set(cues) <= book.keys())
            self.assertEqual(book.keys(),{p.stem for p in (voice/role).glob('*.mp3')})
            self.assertEqual(book.keys(), read(voice/'gem.json').keys())
            self.assertEqual(book.keys(), guides[role].keys())
            for key,(_,text) in book.items():
                line,units = guides[role][key]
                self.assertEqual(line,text)
                self.assertEqual(len(units.split()),len(text),(role,key))
                for ch,unit in zip(text,units.split()):
                    if '\u4e00' <= ch <= '\u9fff':
                        self.assertRegex(unit,'^[a-z]+[1-5]$',(role,key,ch))
                    else:
                        self.assertEqual(unit,ch)

    def test_full_mandarin_plan(self):
        jobs = dict(men_voice.plan())
        self.assertEqual(len(jobs), 615)
        scripts = read(ROOT/'tools/mandarin/men.json')
        for job, payload in jobs.items():
            role, cue = job.split('-')
            self.assertTrue(men_voice.existing(job))
            self.assertEqual(payload['model'], men_voice.MODEL)
            self.assertEqual(payload['input']['voice'], men_voice.ROLES[role][0])
            self.assertEqual(payload['input']['text'], scripts[role][cue][0])
            self.assertEqual(payload['input']['sample_rate'], 24000)
        self.assertIn({'踏实':'ta1 shi2'}, jobs['zhou-right3']['input']['hot_fix']['pronunciation'])
        for key in ('yan-undo4','yan-bxHere','zhou-goFly','zhou-bxWait'):
            fixes = jobs[key]['input']['hot_fix']['pronunciation']
            self.assertTrue(any(word.startswith('落') and syllables.split()[0] == 'luo4'
                                for fix in fixes for word, syllables in fix.items()), key)

    def test_voice_budget(self):
        cost = men_voice.charge
        usage = dict(input_tokens=80, output_tokens=35)
        self.assertEqual(cost(usage), 1080)
        for invalid in (False, 0, -1, 4.1):
            with self.assertRaises(ValueError):
                cost(dict(usage, input_tokens=invalid))
        with TemporaryDirectory() as tmp, patch.object(men_voice, 'OUTPUT', Path(tmp)), \
                patch.object(men_voice, 'record') as record:
            pending = Path(tmp)/'take.pending'
            pending.touch()
            self.assertEqual(men_voice.reservations(), men_voice.RESERVE)
            old = Path(tmp)/'rejected'
            old.mkdir()
            (old/'sample.pending').touch()
            (old/'sample.json').write_text(json.dumps(usage))
            self.assertEqual(men_voice.reservations(), men_voice.RESERVE + cost(usage))
            with self.assertRaises(SystemExit):
                men_voice.run([('test', {})], 2 * men_voice.RESERVE)
            with self.assertRaises(FileExistsError):
                men_voice.run([('take', {})], men_voice.YUAN)
            record.assert_not_called()

    def test_recording_manifest(self):
        folder = ROOT / 'assets/voice'
        with (ROOT/'docs/recordings.csv').open(encoding='utf-8-sig') as f:
            rows = list(csv.DictReader(f))
        clips = {(d if d != 'baixi' else 'snow', path.stem): path
                 for d in ('snow', 'baixi', 'gem', 'deep', 'yan', 'ye', 'zhou')
                 for path in (folder/d).glob('*.mp3')}
        self.assertEqual(len(clips), len(rows))
        for row in rows:
            with self.subTest(role=row['character'], cue=row['cue']):
                clip = clips.pop((row['character'], row['cue']))
                self.assertEqual(hashlib.sha256(clip.read_bytes()).hexdigest(), row['sha256'])
                self.assertGreater(float(row['seconds']), 0)
                male = {'yan':'longjin_v3.1','ye':'longanyang_v3.1','zhou':'longxiaocheng_v3.1'}
                if row['character'] in male:
                    self.assertEqual(row['model'],'qwen-audio-3.1-tts-flash')
                    self.assertEqual(row['voice'],male[row['character']])
                if row['character'] == 'snow':
                    self.assertEqual(row['model'], 'qwen-audio-3.1-tts-plus')
                    self.assertEqual(row['voice'], 'longanlingxin_v3.1')
        self.assertFalse(clips)

    def test_auditions(self):
        jobs = list(plan(CAST, None))
        self.assertEqual(len(jobs), sum(map(len, read(ROOT/'tools/mandarin/readings.json').values())))
        for role, key, payload in jobs:
            self.assertFalse(payload['store'])
            self.assertEqual(payload['response_format']['type'], 'audio')
            content = payload['input'][0]['content'][0]
            self.assertTrue(content['text'])
            self.assertEqual(content['annotations'][0]['type'], 'speech_metadata')
        buf = io.BytesIO()
        with wave.open(buf, 'wb') as wf:
            wf.setparams((1, 2, 24000, 0, 'NONE', ''))
            wf.writeframes(b'\0\0' * 2400)
        data = base64.b64encode(buf.getvalue()).decode('ascii')
        step = {'type': 'model_output', 'content': [{'type': 'audio', 'data': data}]}
        self.assertEqual(extract({'steps': [step]}), buf.getvalue())
        with self.assertRaises(ValueError):
            extract({'steps': []})

if __name__ == '__main__':
    unittest.main()
