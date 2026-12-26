"""Run with a packaged StoneSide directory to test the actual desktop engine."""
from pathlib import Path
import json,os,sys,tempfile,unittest
from unittest.mock import patch
folder=Path(sys.argv[1]).resolve() if sys.argv[1:] else None
dest=tempfile.TemporaryDirectory()
os.environ['ONEMOVE_HOME']=dest.name
sys.path.insert(0,str((folder or Path(__file__).resolve().parents[1])/'engine'))
import server as s
import style,options

class EngineTests(unittest.TestCase):
    def test_cast_matches_styles(self):
        cast=json.loads((Path(__file__).resolve().parents[1]/'assets/voice/cast.json').read_text(encoding='utf8'))
        # The helper retains five style ids for existing older installations.
        self.assertEqual(set(cast)|{'plain','mian','claude','run','ink','jazz'},set(style.STYLES))
        data=dict(action='move',n=19,moves=[72],level='4d')
        for role in cast:
            self.assertEqual(s.style_for(dict(data,style=role)),role)
        s.validate(dict(data,style='former-companion'))
        self.assertEqual(s.style_for(dict(data,style='former-companion')),'plain')
        with self.assertRaises(s.Illegal):s.validate(dict(data,style=[]))

    def test_one_service_per_table(self):
        with s.TableServer((s.HOST,0),s.Handler) as first:
            with self.assertRaises(OSError):
                with s.TableServer(first.server_address,s.Handler):
                    pass

    def test_rules(self):
        with self.assertRaises(s.Illegal):s.replay(19,[0,0])
        with self.assertRaises(s.Illegal):s.replay(19,[361])
        with self.assertRaises(s.Illegal):s.validate(dict(action='move',n=19,level='4d',moves=[],style={}))
        self.assertEqual(s.replay(9,[0,1,40,9])[0][0],0)
    def test_settings(self):
        with self.assertRaises(s.Illegal):s.engine.configure(dict(action='save',config={**s.engine.opt,'exe':'other.exe'}))
        self.assertEqual(s.engine.configure({'action':'read'})['config']['threads'],4)
    def test_roles(self):
        b=bytearray(361);b[100]=2
        effects=set()
        for k in style.STYLES:
            data=tuple(style.bias(k,19,i,b,1,100,s.adj(19)[i]) for i in range(361))
            self.assertTrue(all(.72<x<1.38 for x in data))
            effects.add(data)
        self.assertEqual(len(effects),9)
    def test_rank_check(self):
        kata=s.Kata()
        moves=list(range(9))
        normal=dict(rootInfo=dict(scoreLead=0,visits=48),moveInfos=[dict(order=0,move='Q16',scoreLead=0,visits=40)])
        def reply(data):
            if data['maxVisits']==1:
                self.assertEqual(data['overrideSettings']['humanSLProfile'],'rank_7d')
                self.assertEqual(len(data['moves']),8)
                return dict(humanPolicy=[.003]*362,policy=[.001]*362)
            return normal
        with patch.object(kata,'request',side_effect=reply):
            a=kata.pulse(19,moves,10,normal,check='7d')
            self.assertEqual(a['joseki'],dict(rank=7,human=.003,ai=.001))
            self.assertNotIn('joseki',kata.pulse(19,moves,10,normal))
        with self.assertRaises(s.Illegal):
            s.validate(dict(action='move',n=19,moves=moves,level='7d',checkJoseki='yes'))
    def test_sides(self):
        for turns,sign in [(4,1),(5,-1)]:
            with patch.object(s.engine,'trace',side_effect=[(7,[]),(3,[4]),(5,[]),(8,[])]):
                p=s.engine.pulse(19,list(range(turns)),99,{})
                self.assertEqual([p[k] for k in ('prior','before','now','after')],[v*sign for v in (5,3,7,8)])
    @unittest.skipUnless(folder,'pass packaged directory for native smoke test')
    def test_runtime(self):
        self.addCleanup(s.engine.configure,{'action':'save','config':s.engine.opt.copy()})
        info=s.engine.ensure()
        self.assertEqual(info['default'],'4d')
        self.assertEqual(set(info['styles']),set(style.STYLES))
        for key in ['claude','former-companion']:
            r=s.engine.go(dict(action='move',n=19,moves=[72],level='4d',style=key))
            s.replay(19,[72,r['move']])
        levels=[x['id'] for x in info['levels']]
        self.assertEqual(len(levels),13)
        def ask(n,moves,level='4d',action='move'):
            return s.engine.go(dict(action=action,n=n,moves=moves,level=level,style='mian'))
        for rank in levels:
            r=ask(19,[72,41,288,281,300,282,342],rank)
            s.replay(19,[72,41,288,281,300,282,342,r['move']])
            self.assertGreater(r['pulse']['now']-r['pulse']['before'],4)
            samples=r['pulse']['evidence']
            self.assertEqual([len(t['points']) for t in samples],[361]*3)
            self.assertTrue(all(t['candidates'] for t in samples))
        for n in [9,13,19]:
            inspected=ask(n,[1,5],'5d','analyze')
            self.assertEqual(len(inspected['ownership']),n*n)
            self.assertEqual(len(inspected['ownershipStdev']),n*n)
            self.assertIn('dead',ask(n,[1,5,-1,-1],'5d','dead'))
            self.assertIn('blackLead',ask(n,[1,5],'4d','scan'))
        changed=dict(s.engine.opt,threads=3,visits=128)
        self.assertTrue(s.engine.configure({'action':'test','config':changed})['ok'])
        self.assertEqual(s.engine.opt['threads'],4)
        self.assertTrue(s.engine.configure({'action':'save','config':changed})['ok'])
        self.assertEqual(options.load()['threads'],3)
        self.assertEqual(options.load()['visits'],128)
        with self.assertRaises(s.EngineError):
            options.ALLOWED['network'].add(changed['human'])
            s.engine.configure({'action':'save','config':dict(changed,network=changed['human'])})
        self.assertEqual(s.engine.ensure()['threads'],3)
        self.assertEqual(options.load(),changed)

if __name__=='__main__':
    try:unittest.main(argv=sys.argv[:1],verbosity=2)
    finally:
        s.engine.close()
        dest.cleanup()

