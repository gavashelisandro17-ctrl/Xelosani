import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
W, H, SPP, OUT = int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
FR = [int(x) for x in sys.argv[5].split(',')] if len(sys.argv) > 5 else range(0, 56)
N = 56
reset()
bronze = lambda n, r=.24, b='z': metal(n, 'b08a5b', r, b)
P = pal(jamb=bronze('brz'), door=bronze('brzd', .27), door2=bronze('brzd', .27), wall=wood('wal', '3b2115', '6b4027', '8d5a38'), cop=metal('copb', '8f7350', .2),
        trim=metal('brzp', 'c39a66', .12, None), front=bronze('brzd', .27), low=None, btn=metal('btnb', 'e2d3ba', .2, None),
        lobby=stone('tra', 'e9e2d6', 'd8cdbc', 'a08f78', .8, .14), tile=(1.2, 1.05), sill=metal('sillb', '9a7c55', .33, 'x'))
DW = 1.1
cabin(P, 1.6, 1.6, 2.35, DW, dict(mirror='half', ceil='spots', panels=3, back=3, floors=9, lit='9', floor='1', grid=(2, 2), light=1.1))
area((-.55, .75, 1.9), (.8, .62, 1.4), .3, 2, (1, .88, .72))
L = doors(P, DW, 0); portal(P, DW, .16, num='1', half=4.2, H=3.15)
# ფოიე
fl = stone('flr', 'cfc7ba', 'b7ad9d', '8a7d6b', .7, .07)
g = .003
for i in range(-4, 5):
    for j in range(0, 10): box(fl, i*1-.5+g/2, i*1+.5-g/2, -.03-(j+1)*1+g/2, -.03-j*1-g/2, -.03, 0, .0008)
box(P['dark'], -5, 5, -10, 0, -.05, -.031, 0)
box(plain('cl', 'f1eee8', .6), -4.2, 4.2, -9.5, .1, 3.15, 3.25, 0)
wl = wood('oak', '6b4a30', '8f6845', 'ad8358')
for i in range(95):  # ვერტიკალური რეიკები მარცხენა კედელზე
    y = -.12-i*.1
    if y > -9.4: box(wl, -4.2, -4.14, y-.036, y, 0, 3.15, .003)
box(plain('lw', '1d1713', .8), -4.3, -4.2, -9.5, .1, 0, 3.15, 0)
box(P['lobby'], 4.2, 4.3, -5.4, .1, 0, 3.15, 0)
for y in (-9.4, -8.1, -6.8, -5.5): box(plain('mul', '26231f', .4), 4.18, 4.26, y-.03, y+.03, 0, 3.15, .002)
for x in range(-4, 5): box(plain('mul', '26231f', .4), x*1.05-.03, x*1.05+.03, -9.52, -9.44, 0, 3.15, .002)
for s in (-1.7, 1.7):
    box(glow('lin', 'ffedd2', 11), s-.03, s+.03, -8.8, -.7, 3.142, 3.149, 0); area((s, -4.7, 3.13), (s, -4.7, 0), .1, 95, (1, .88, .72), 8)
box(glow('graze', 'ffdfb4', 14), -4.1, 4.1, -.09, -.06, 3.146, 3.149, 0); area((0, -.12, 3.12), (0, -.02, 0), 8, 60, (1, .84, .64), .04)
plant(1.62, -.5, 1.55, '2b2a28', 3); plant(-3.35, -.75, 1.85, 'd9d3c7', 5)
sofa(3.3, -2.6, '7d6a55', -1.57, 1.3); sofa(3.3, -4.5, '7d6a55', -1.57, 1.3)
world('lobby', 1.4, 2.2)
area((4.0, -7.4, 1.7), (0, -4, 1), 3.4, 150, (.86, .92, 1), 2.6)
setup(W, H, SPP, .1)
cam = camera((0, -6.2, 1.5), (0, 0, 1.35), 30)
e = lambda t: t*t*(3-2*t); cl = lambda t: max(0, min(1, t))
TALL = H > W  # ვერტიკალური კადრები რეკლამისთვის: N = 41, კამერა პირდაპირ შედის კაბინაში
if TALL: N = 41
for f in FR:
    t = f/(N-1)
    k = e(cl((t-.16)/.36)); walk = e(cl(t/.80)); turn = e(cl((t-.66)/.34))
    for i, o in enumerate(L): o.location.x = (-1 if i % 2 == 0 else 1)*k*DW/2
    if TALL:
        k = e(cl((t-.04)/.42)); y = -4.6+4.75*e(cl(t/.97))
        for i, o in enumerate(L): o.location.x = (-1 if i % 2 == 0 else 1)*k*DW/2
        look(cam, (0, y, 1.45), (0, y+3, 1.36)); cam.data.lens = 32-9*e(cl((t-.35)/.6))
        shoot(f'{OUT}/t{f:03d}.png'); continue
    y = -6.2+walk*6.72; x = -.22*turn; z = 1.5+.02*math.sin(walk*18)*(1-walk)
    a = turn*1.36; r = 3
    look(cam, (x, y, z), (x+r*math.sin(a), y+r*math.cos(a), z-.12+.10*turn)); cam.data.lens = 30-7*e(cl((t-.42)/.3))+2.5*e(cl((t-.74)/.26)); cam.data.shift_x = -.19*(1-e(cl(t/.42)))
    shoot(f'{OUT}/h{f:03d}.png')
