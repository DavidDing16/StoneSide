"""Exercise the offline plan and Realtime audio handling without a connection or API key."""
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock
import base64
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
import gpt_voice as speech

class VoiceTest(unittest.TestCase):
    def test_roles_and_prompts(self):
        cast = speech.read(speech.rootv / 'cast.json')
        self.assertEqual(cast.keys(), speech.actors.keys())
        for role in cast:
            book = speech.read(speech.rootv / (role + '.json'))
            for key, (mood, text) in book.items():
                with self.subTest(role=role, cue=key):
                    self.assertTrue(speech.spec(role, key, mood, text, 1))
        prompt = speech.spec('gem', 'catch1', 'wow', '哎！还给我嘛。', 1)
        prompt += speech.spec('deep','bxGood1','grin','嗯，这手棋真好。',1)
        self.assertIn('归还的还', prompt)
        self.assertIn('好坏的好', prompt)

    def test_realtime_audio(self):
        ws = Mock()
        ws.__iter__ = Mock(return_value=iter([
            SimpleNamespace(type='response.output_audio.delta', delta=base64.b64encode(b'\0\1')),
            SimpleNamespace(type='response.output_audio_transcript.delta', delta='好棋。'),
            SimpleNamespace(type='response.output_audio.delta', delta=base64.b64encode(b'\2\3')),
            SimpleNamespace(type='response.done',
                            response=SimpleNamespace(status='completed', usage=Mock()))
        ]))
        audio, transcript, _ = speech.make(ws, '好棋。', '自然口语', 'shimmer')
        req = ws.response.create.call_args.kwargs['response']
        self.assertEqual(req['conversation'], 'none')
        self.assertEqual(req['output_modalities'], ['audio'])
        self.assertEqual(req['audio']['output']['voice'], 'shimmer')
        self.assertEqual(audio, b'\0\1\2\3')
        self.assertEqual(speech.canon(transcript), '好棋')

if __name__ == '__main__':
    unittest.main()
