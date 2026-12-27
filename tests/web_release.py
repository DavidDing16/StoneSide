"""Run against the generated Windows release. No network or user configuration required."""
from pathlib import Path
import http.client
import hashlib
import io
import re
import os
import sys
import tempfile
import threading
import unittest
from unittest.mock import patch
import zipfile

out=Path(sys.argv[1] if sys.argv[1:] else 'out/web-0.2').resolve()
site=out/'site'
temp=tempfile.TemporaryDirectory()
os.environ['ONEMOVE_HOME']=temp.name
sys.path.insert(0,str(out/'helper/engine'))
import helper

class WebTests(unittest.TestCase):
    def test_static_only(self):
        with zipfile.ZipFile(out/'StoneSide-Web-0.2.zip') as z:
            self.assertIsNone(z.testzip())
            self.assertEqual(set(z.namelist()),{p.relative_to(site).as_posix() for p in site.rglob('*') if p.is_file()})
            self.assertEqual(sum(x.startswith('assets/voice/') for x in z.namelist()),1230)
            self.assertFalse(any(x.endswith(('.py','.dll','.log','.sgf','.part')) for x in z.namelist()))
            self.assertEqual(hashlib.sha256(z.read('g170b10.dat')).hexdigest(),helper.BUNDLE['g170b10.txt.gz'][1])
            self.assertLess(len(z.read('index.html')),500000)

    def test_human_assets(self):
        page=(site/'index.html').read_text(encoding='utf8')
        self.assertIn("startCfg.level='human5'",page)
        worker=re.search(r'rankURL="(human/play\.[0-9a-f]+\.js)"',page)[1]
        src=(site/worker).read_text(encoding='utf8')
        assets=re.findall(r'"file": "([^"]+)"',src)
        self.assertIn(re.search(r'workerModel="human/([^"]+)"',page)[1],assets)
        self.assertEqual(sum((site/'human'/p).stat().st_size for p in assets if p.startswith('rank.')),52584194)
        for name in [Path(worker).name,*assets]:
            content=(site/'human'/name).read_bytes()
            self.assertEqual(hashlib.sha256(content).hexdigest()[:16],name.split('.')[1])

    def test_permissions(self):
        with helper.server.TableServer(('127.0.0.1',0),helper.Helper) as app:
            threading.Thread(target=app.serve_forever,daemon=True).start()
            try:
                def request(method,path,origin,host=helper.ADDRESS):
                    conn=http.client.HTTPConnection(*app.server_address,timeout=5)
                    # Match browser requests. Unread GET/preflight bodies can reset the socket on Windows.
                    body=b'{}' if method=='POST' else None
                    conn.request(method,path,body,headers={'Origin':origin,'Host':host,'Content-Type':'application/json'})
                    response=conn.getresponse()
                    response.read()
                    conn.close()
                    return response.status,response.getheader('Access-Control-Allow-Origin')
                for origin in ('https://stoneside.pages.dev','https://davidding16.github.io',
                               'http://127.0.0.1:18767'):
                    self.assertEqual(request('OPTIONS','/api/go',origin),(204,origin))
                    with patch.object(helper.engine,'go',return_value={'move':42}) as go:
                        self.assertEqual(request('POST','/api/go',origin),(200,origin))
                        go.assert_called_once_with({})
                    self.assertEqual(request('POST','/api/config',origin),(403,None))
                    self.assertEqual(request('GET','/progress',origin),(403,None))
                    self.assertEqual(request('GET','/api/status',origin),(200,origin))
                for origin in ('https://example.com','https://test.stoneside.pages.dev',
                               'https://stoneside.pages.dev.example.com','http://stoneside.pages.dev'):
                    self.assertEqual(request('GET','/api/status',origin),(403,None))
                    self.assertEqual(request('OPTIONS','/api/go',origin),(403,None))
                self.assertEqual(request('GET','/api/status',helper.URL,'example.com'),(403,None))
            finally:app.shutdown()

    def test_download(self):
        key='g170b10.txt.gz'
        file=helper.STORE/key
        with patch('urllib.request.urlopen',side_effect=lambda *a,**kw:io.BytesIO(b'broken')):
            with self.assertRaises(helper.Illegal):helper.retrieve(key)
        self.assertFalse(file.exists())
        self.assertFalse(file.with_suffix('.part').exists())
        with patch('urllib.request.urlopen',side_effect=[OSError(),OSError(),io.BytesIO(b'bad'),
                                                        io.BytesIO((site/'g170b10.dat').read_bytes())]) as read:
            self.assertEqual(helper.retrieve(key),file)
            self.assertEqual([c.args[0] for c in read.call_args_list[2:]],[
                'https://stoneside.pages.dev/g170b10.dat','https://davidding16.github.io/StoneSide/g170b10.dat'])
        file.unlink()
        with patch('urllib.request.urlopen',side_effect=[OSError(),(site/'g170b10.dat').open('rb')]) as read:
            self.assertEqual(helper.retrieve(key),file)
            self.assertEqual(helper.retrieve(key),file)
            self.assertEqual(read.call_count,2)

if __name__=='__main__':
    try:unittest.main(argv=sys.argv[:1],verbosity=2)
    finally:temp.cleanup()
