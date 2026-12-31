"""რეკლამის ხმა: მთლიანად სინთეზირებული, საავტორო უფლებების გარეშე. python sound.py out.wav"""
import numpy as np, sys, wave
R = 48000; T = 18.5; n = int(R*T); L = np.zeros(n); Rr = np.zeros(n); rng = np.random.default_rng(4)
hz = lambda m: 440*2**((m-69)/12)
def add(at, s, g=1, pan=0):
    i = int(at*R); s = s[:max(0, n-i)]*g
    L[i:i+len(s)] += s*np.cos((pan+1)*np.pi/4); Rr[i:i+len(s)] += s*np.sin((pan+1)*np.pi/4)
t_ = lambda d: np.arange(int(R*d))/R
def low(x, k):  # მარტივი დაბალი სიხშირის ფილტრი
    y = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1/R); return np.fft.irfft(y/(1+(f/k)**4)**.5, len(x))
def kick(): t = t_(.35); return np.sin(2*np.pi*(48*t+16*(1-np.exp(-t*32))))*np.exp(-t*11)
def hat(): t = t_(.06); x = rng.normal(size=len(t)); return (x-low(x, 7000))*np.exp(-t*70)
def clap(): t = t_(.22); x = rng.normal(size=len(t)); return (low(x, 5000)-low(x, 900))*np.exp(-t*22)
def bell(m, d=1.8): t = t_(d); return sum(a*np.sin(2*np.pi*hz(m)*k*t)*np.exp(-t*q) for k, a, q in ((1, 1, 2.6), (2.0, .35, 4), (3.01, .22, 7), (5.4, .1, 12)))*np.minimum(1, t*400)
def pluck(m): t = t_(.4); return sum(np.sin(2*np.pi*hz(m)*k*t)/k**1.6 for k in (1, 2, 3, 4))*np.exp(-t*10)*np.minimum(1, t*300)
def pad(ms, d):
    t = t_(d); x = sum(np.sin(2*np.pi*hz(m)*(1+c)*t+m)+.4*np.sin(4*np.pi*hz(m)*(1+c)*t) for m in ms for c in (-.002, .002)); return x*np.minimum(1, t*5)*np.minimum(1, (d-t)*6)
def whoosh(d=.6): t = t_(d); x = rng.normal(size=len(t)); return (low(x, 1800)-low(x, 200))*np.sin(np.pi*t/d)**2
def ding(at): add(at, bell(88), .16, -.2); add(at+.14, bell(84), .16, .2)
# 0–2.5: გაჩერებული ლიფტი
t = t_(2.5); hum = (np.sin(2*np.pi*50*t)+.5*np.sin(2*np.pi*100*t)+.25*np.sin(2*np.pi*150*t))*np.minimum(1, t*4)
flick = (np.sin(2*np.pi*7.3*t)*np.sin(2*np.pi*3.1*t) > .1); add(0, hum*(.35+.65*low(flick.astype(float), 60)), .11)
for a in (.35, .95, 1.55): add(a, low(rng.normal(size=int(R*.18)), 420)*np.exp(-t_(.18)*26), 4); add(a, kick(), .35)
def motor(d):  # კარის ძრავი: ადის და ჩერდება
    t = t_(d); p = 2*np.pi*np.cumsum(95+75*np.sin(np.pi*t/d))/R; x = rng.normal(size=len(t))
    return (np.sin(p)+.5*np.sin(2*p)+.3*np.sin(3*p)+1.2*(low(x, 1500)-low(x, 300)))*np.sin(np.pi*t/d)**.7
for a in (.5, 1.1, 1.7): add(a, motor(.36), .2)
add(2.3, low(rng.normal(size=int(R*.14)), 300)*np.exp(-t_(.14)*30), 3.4)
for a in (2.36, 2.46, 2.5): add(a, hat()+low(rng.normal(size=int(R*.06)), 2500)*np.exp(-t_(.06)*90), .4)  # შუქის რელე
add(1.9, whoosh(.65), .5)
# 2.5–14.5: მოძრაობა, 120 bpm
CH = [(57, 60, 64, 67), (53, 57, 60, 64), (48, 55, 60, 64), (55, 59, 62, 67)]
for b in range(6):
    a = 2.5+2*b; c = CH[b % 4]; add(a, pad([m for m in c], 2.05), .028)
    for i in range(4): add(a+i*.5, kick(), .62)
    for i in (1, 3): add(a+i*.5, clap(), .32)
    for i in range(8): add(a+.25*i+(.0 if i % 2 else .125*0), hat(), .11 if i % 2 else .06, .3)
    for i in range(8): t = t_(.24); add(a+i*.25, np.sin(2*np.pi*hz(c[0]-24+(12 if i % 4 == 3 else 0))*t)*np.exp(-t*5)*np.minimum(1, t*200), .3)
    for i in range(16): add(a+i*.125, pluck(c[(i*3) % 4]+12), .055, .5*np.sin(i))
ding(2.5)
for a in (6.5, 8.5, 10.5, 12.5): add(a-.35, whoosh(), .42); ding(a+.12)
# 14.5: ფინალი
add(14.1, whoosh(.7), .55); add(14.5, kick(), .8); add(14.5, pad((45, 57, 60, 64, 71), 4), .03)
for i, m in enumerate((69, 72, 76, 81)): add(14.5+i*.25, bell(m), .1, (i-1.5)*.3)
ding(16)
m = np.stack([L, Rr]); m = np.tanh(m*1.15); m *= .89/np.abs(m).max(); m[:, -int(R*.7):] *= np.linspace(1, 0, int(R*.7))
w = wave.open(sys.argv[1], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((m.T*32767).astype('<i2').tobytes()); w.close()
