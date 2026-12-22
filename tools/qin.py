"""Render the original solo 留白 with modelled plucked strings. Requires numpy, scipy and lameenc."""
from pathlib import Path
import numpy as np
from scipy import signal
import lameenc

SR=32000
DURATION=204
ROOT=Path(__file__).resolve().parents[1]
rng=np.random.default_rng(201)

# Each phrase is timed independently, with room for the previous string to fade.
# Seconds from phrase start, MIDI pitch, relative touch, technique.
score=[
 (0,[(.35,41,.76,'o'),(2.18,48,.76,'o'),(3.62,50,.66,'u'),(6.8,53,.61,'o'),
     (8.01,55,.48,'v'),(9.83,53,.49,'d'),(13.45,48,.66,'o'),(15.24,43,.52,'o')]),
 (21,[(0,36,.73,'o'),(.19,48,.42,'o'),(3.4,55,.66,'o'),(4.8,57,.53,'u'),
      (7.2,60,.42,'h'),(8.83,57,.52,'d'),(12.55,53,.56,'v'),(15.34,50,.48,'o')]),
 (43,[(0,48,.6,'o'),(1.53,53,.56,'o'),(2.14,55,.49,'v'),(4.82,60,.4,'h'),
      (7.41,65,.33,'h'),(8.67,62,.38,'h'),(11.95,57,.59,'v'),(14.24,53,.45,'d'),
      (17.78,41,.72,'o')]),
 (66,[(0,43,.65,'o'),(3.11,50,.65,'o'),(5.41,48,.46,'d'),(9.96,36,.62,'o'),
      (10.15,43,.35,'o'),(13.25,41,.62,'u')]),
 (86,[(0,65,.39,'h'),(2.87,60,.39,'h'),(4.43,62,.39,'h'),(8.55,55,.55,'o'),
      (9.8,57,.42,'v'),(11.75,53,.57,'d'),(15.18,48,.54,'o'),(16.54,50,.49,'u')]),
 (109,[(0,41,.81,'o'),(1.67,48,.59,'o'),(2.73,50,.52,'u'),(4.7,53,.62,'o'),
       (5.45,57,.52,'v'),(6.96,60,.43,'h'),(10.27,62,.42,'v'),(13.2,60,.5,'d'),
       (14.27,55,.48,'o'),(17.6,53,.61,'v')]),
 (133,[(0,38,.63,'o'),(2.96,45,.57,'o'),(4.52,50,.62,'o'),(8.86,48,.6,'v'),
       (10.68,43,.51,'o'),(14.52,41,.66,'o')]),
 (154,[(0,53,.39,'h'),(1.8,60,.38,'h'),(4.48,65,.31,'h'),(8.22,57,.53,'v'),
       (9.54,55,.5,'d'),(12.11,53,.57,'o'),(13.24,50,.49,'v'),(17.52,48,.57,'o')]),
 (178,[(0,41,.7,'o'),(2.6,48,.57,'o'),(4.54,50,.51,'u'),(7.9,53,.48,'o'),
       (11.96,48,.43,'d'),(15.07,36,.47,'o'),(15.31,41,.57,'o'),(17.41,53,.27,'h')])
]

def pluck(note,tech):
    harmonic=tech=='h'
    pressed=tech in 'udv'
    f=440*2**((note-69+rng.normal(0,.018))/12)
    t=np.arange(int(SR*(4.7 if pressed else 7.1)))/SR
    offset=.065*np.exp(-t/.065)
    if pressed:
        # Pitch arrives after the pluck. A softer oscillation follows the left hand.
        pos=np.clip((t-.16)/rng.uniform(.31,.56),0,1)
        if tech!='v':offset+=(-1.88 if tech=='u' else 2.04)*(1-pos*pos*(3-2*pos))
        offset+=.085*np.sin(2*np.pi*(3.05*t+.27*t*t))*np.clip((t-.52)*3,0,1)*np.exp(-t/2.2)
    phase=2*np.pi*f*np.cumsum(2**(offset/12))/SR
    point=rng.uniform(.106,.172)
    y=np.zeros_like(t)
    for k in range(1,7 if harmonic else 23):
        # Pinch point, soundboard response and faster decay of upper partials.
        gain=(1/k**2.35 if harmonic else np.sin(np.pi*k*point)/k**1.30)
        gain*=.74+.35*np.exp(-((f*k-240)/110)**2)+.14*np.exp(-((f*k-540)/160)**2)
        decay=(.91 if pressed else .62)+k**1.35*(.115 if pressed else .072)
        end=min(t.size,int(8/decay*SR))
        a=t[:end]
        angle=phase[:end]*k*np.sqrt(1+k*k*.000045)+rng.uniform(-.25,.25)
        y[:end]+=gain*np.exp(-decay*a)*np.sin(angle)
    # Short contact and quiet string friction, without a metronome or backing pad.
    noise=signal.sosfilt(signal.butter(2,[400,2450],fs=SR,btype='bandpass',output='sos'),rng.normal(size=t.size))
    y+=noise*(.052*np.exp(-t/.023)+(.007*np.exp(-((t-.32)/.16)**2) if pressed else 0))
    y*=1-np.exp(-t/(.008 if harmonic else .003))
    y[-(SR//3):]*=np.linspace(1,0,SR//3)
    return y/np.sqrt(np.mean(y[:SR//2]**2))

def render():
    direct=np.zeros((SR*DURATION,2),np.float32)
    for start,notes in score:
        for off,note,vol,tech in notes:
            p=int((start+off)*SR)
            x=pluck(note,tech)
            pan=(note-50)*.006+rng.uniform(-.035,.035)
            direct[p:p+len(x)]+=x[:,None]*vol*np.array([1-pan,1+pan])
    # Warm wooden body and a small, dark room with a short stereo tail.
    for ch in range(2):
        t=np.arange(int(SR*2.9))/SR
        ir=rng.standard_normal(t.size)*np.exp(-t*2.75)*(1-np.exp(-t*13))
        ir[:int(.026*SR)]=0
        ir=signal.sosfilt(signal.butter(2,2100,fs=SR,output='sos'),ir)
        ir*=.19/np.linalg.norm(ir)
        for ms,amp in [(13,.083),(29,.063),(57,.056),(87,.038)]:
            ir[int(SR*(ms+ch*2)/1000)]+=amp
        y=direct[:,ch]
        y+=signal.oaconvolve(y,ir.astype('f'))[:len(y)]
        y[:]=signal.sosfilt(signal.butter(2,[52,3600],btype='bandpass',fs=SR,output='sos'),y)
    direct[-2*SR:]*=np.linspace(1,0,2*SR)[:,None]
    direct*=10**(-30/20)/np.sqrt(np.mean(direct**2))
    return direct

def encode(dest,y):
    enc=lameenc.Encoder()
    enc.set_bit_rate(128)
    enc.set_in_sample_rate(SR)
    enc.set_channels(2)
    enc.set_quality(2)
    assert np.max(np.abs(y))<.98
    dest.write_bytes(enc.encode((y*32767).astype('<i2').tobytes())+enc.flush())

if __name__=='__main__':
    encode(ROOT/'assets/sound/qin.mp3',render())
