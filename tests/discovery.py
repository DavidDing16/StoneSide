"""Run without KataGo. Only temporary, synthetic locations are searched."""
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
import os,sys,unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'engine'))
import discover
import options
import server

class DiscoveryTests(unittest.TestCase):
    def test_bounded(self):
        with TemporaryDirectory() as folder:
            root=Path(folder).resolve()
            files=['engine/runtime/katago.exe','engine/models/kata1-b18.bin.gz',
                   'engine/human.bin.gz','engine/katago-Setup.exe','misc/katago.exe',
                   'engine/readme.txt','engine/runtime/other.exe']
            for name in files:
                f=root/name
                f.parent.mkdir(parents=True,exist_ok=True)
                f.touch()
            with patch('subprocess.Popen',side_effect=AssertionError("discovery ran a program")):
                choices=discover.discover([root,root],os.pathsep.join(['.',str(root/'engine/runtime')]))
            self.assertEqual(choices,{k:[str(root/f)] for k,f in zip(discover.SLOTS,files)})
            self.assertEqual(discover.discover([Path('.')],''),dict(exe=[],network=[],human=[]))

    def test_configuration(self):
        with TemporaryDirectory() as folder:
            root=Path(folder).resolve()
            pref=root/'prefs.json'
            exe=root/'katago.exe'
            model=root/'model.bin.gz'
            for file in (exe,model):file.touch()
            empty=dict(options.DEFAULTS,exe='',network='',human='')
            selected=dict(empty,exe=str(exe),network=str(model))
            allowed={k:set() for k in options.FILES}
            with patch.multiple(options,PREF=pref,DEFAULTS=empty,ALLOWED=allowed,EXTERNAL=True):
                instance=server.Kata()
                with self.assertRaises(server.EngineError):instance.ensure()
                with self.assertRaises(ValueError):options.validate(selected)
                with patch.object(discover,'common_locations',return_value=[root]),patch.dict(os.environ,{'PATH':''}):
                    instance.configure({'action':'discover'})
                self.assertEqual(instance.opt,empty)
                self.assertIsNone(instance.proc)
                self.assertFalse(pref.exists())
                options.validate(selected)
                options.save(selected)
                self.assertEqual(options.load(),selected)
                model.unlink()
                with self.assertRaises(ValueError):options.validate(selected)

if __name__=='__main__':unittest.main()
