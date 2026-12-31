"""კატალოგის მოდელები: python models.py ID VIEW W H SPP OUT   (VIEW: hall | cab)"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
ID, VIEW, W, H, SPP, OUT = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6]), sys.argv[6]
NUM = sys.argv[7] if len(sys.argv) > 7 else '4'  # სართული პანორამული ლიფტის ტაბლოზე
reset()
def floor(m, s=1, n=5, d=8):
    g = .0025
    for i in range(-n, n+1):
        for j in range(d): box(m, i*s-s/2+g/2, i*s+s/2-g/2, -.03-(j+1)*s+g/2, -.03-j*s-g/2, -.03, 0, .0006)
    box(plain('dark', '0c0d0e', .7), -n*s-1, n*s+1, -d*s-1, 0, -.05, -.031, 0)
def room(cm, h, back=-7, w=3.6, side=None):
    box(cm, -w, w, back, .1, h, h+.08, 0); m = side or cm
    for s in (-1, 1): box(m, *sorted((s*w, s*(w+.1))), back, .1, 0, h, 0)
white = lambda: plain('wh', 'eceae5', .75, .12)
spec = dict(half=3.6, H=2.8)
hall = ((-1.75, -3.9, 1.5), (.12, 0, 1.18), 30); exp = 0

if ID == 'city':      # საცხოვრებელი კორპუსი: ფოლადი
    w, d, dw = 1.1, 1.4, .9; P = pal(lobby=plain('pl', 'dfdcd4', .8, .2), floor=terrazzo('tz2', '55585b', ['2b2d30', '8a8d90', 'c8c8c4', '3d4043'], .25))
    cabin(P, w, d, 2.2, dw, dict(mirror='half', ceil='panel', floors=9, lit='5', warm='fff1de', light=.9)); L = 1; side = True
    floor(terrazzo('tz', 'cfcac0', ['8d8578', 'efece6', '5d5a55', 'b79f80', 'dcd6ca'], .12), 1.0); room(white(), 2.8)
    box(plain('dadog', '6f8a86', .45, .1), -3.6, -dw/2-.15, -.006, 0, 0, 1.25, .001); box(plain('dadog', '6f8a86', .45), dw/2+.15, 3.6, -.006, 0, 0, 1.25, .001)
    for x in (-1.2, 1.2): box(glow('tube', 'fff1df', 9), x-.6, x+.6, -2.2, -2.02, 2.775, 2.795, .002); area((x, -2.1, 2.76), (x, -2, 0), 1.2, 45, (1, .94, .85), .2)
    area((-3, -5.5, 2), (0, -1, 1), 2, 70, (.85, .92, 1)); world('apartment', .5)
elif ID == 'panorama':  # მინის ლიფტი
    w, d, dw = 1.4, 1.5, .9; P = pal(frame=metal('fr', '4b4f53', .28), floor=stone('gr', '6b6d6f', '4a4c4e', 'a5a7a9', 2, .1), jamb=metal('fr', '4b4f53', .28))
    cabin(P, w, d, 2.35, dw, dict(glass=1, ceil='spots', floors=6, lit=NUM, floor=NUM, grid=(2, 2), warm='fff0dc')); side = False; spec = None
    fl = stone('fl', 'd9d8d4', 'c4c3bf', '9b9a96', .8, .06); floor(fl, 1.2, 6, 8)
    for i in range(-7, 8):
        for j in range(8): box(fl, i*1.2-.599, i*1.2+.599, 2.3+j*1.2, 2.3+(j+1)*1.2-.002, -.03, 0, 0)
    fm = metal('fr', '4b4f53', .28)
    for x in (-1.0, 1.0):
        for y in (.0, 2.05): box(fm, x-.05, x+.05, y-.05, y+.05, 0, 7, .004)
    for z in (2.55, 5.4):
        for y in (0, 2.05): box(fm, -1, 1, y-.05, y+.05, z, z+.14, .004)
        for x in (-1, 1): box(fm, x-.05, x+.05, 0, 2.05, z, z+.14, .004)
    for s in (-1, 1): box(fl, *sorted((s*1.06, s*9)), 0, 2.3, -.03, 0, 0)
    box(fl, -1.06, 1.06, 2.1, 2.3, -.03, 0, 0)
    box(P['dark'], -1.06, 1.06, .16, 2.1, -.4, -.35, 0)
    for x in (-1.0, 1.0): box(glass(), x-.006, x+.006, .06, 1.99, .02, 2.55, 0); box(glass(), x-.006, x+.006, .06, 1.99, 2.7, 5.4, 0)
    box(glass(), -.95, .95, 2.04, 2.052, .02, 2.55, 0)
    for s in (-1, 1): box(glass(), *sorted((s*.62, s*.95)), -.01, .002, .02, 2.55, 0)
    cl = plain('wall2', 'e6e4df', .7)
    for x in (-5.4, 5.4): box(cl, x-.2, x+.2, 6.5, 6.9, 0, 7, .01)
    for x in range(-8, 9): box(fm, x*1.1-.025, x*1.1+.025, 7.4, 7.5, 0, 7, 0)
    for z in (0, 2.6, 5.2): box(fm, -9, 9, 7.4, 7.5, z, z+.06, 0)
    box(cl, -9, 9, 5.6, 7.4, 3.0, 3.35, .01); box(cl, -9, 9, -9, 7.4, 6.6, 6.7, 0)
    for x in (-2.6, 2.6): box(glow('ln', 'fff3e2', 8), x-.04, x+.04, -6, 5, 6.58, 6.6, 0); area((x, -1, 6.5), (x, -1, 0), .2, 240, (1, .95, .88), 9)
    plant(-2.1, 1.2, 1.9, 'dcd9d2', 8); plant(2.35, .3, 1.6, '2b2a28', 4); world('city', 1.3, 1.2); hall = ((-2.5, -4.1, 1.55), (.1, .6, 1.32), 27)
elif ID == 'clinic':    # საავადმყოფოს ლიფტი
    w, d, dw = 1.4, 2.4, 1.3; P = pal(wall=plain('lam', 'dfe5e4', .32), floor=plain('vin', '7f979b', .4, .05), lobby=plain('pc', 'e8ecea', .6, .08))
    cabin(P, w, d, 2.3, dw, dict(ceil='panel', panels=4, floors=5, lit='3', floor='3', bumpers=1, warm='f6f8ff', light=.95, mirror=None)); side = True
    floor(plain('vf', 'bcc9c8', .22, .02), 4, 2, 3); room(plain('cw', 'f2f3f1', .7), 2.8, -9)
    for s in (-1, 1): box(plain('hr', '4f7f86', .4), *sorted((s*(dw/2+.36), s*3.6)), -.055, -.012, .82, .95, .015)
    for y in (-1.6, -4.0): box(glow('pn', 'f4f7ff', 5.5), -.6, .6, y-.3, y+.3, 2.79, 2.796, 0); area((0, y, 2.76), (0, y, 0), 1.2, 60, (.94, .97, 1), .6)
    e = 1.75; m = metal('steel', 'c4c6c7'); wt = plain('mat', 'f7f8f8', .9, .3); bl = plain('blan', '6fa3ad', .95, .4)  # საწოლი
    box(wt, e-.42, e+.42, -2.45, -.55, .62, .76, .05).modifiers['b'].segments = 5; box(bl, e-.44, e+.44, -2.47, -1.15, .64, .785, .05).modifiers['b'].segments = 5
    box(wt, e-.28, e+.28, -.95, -.6, .76, .87, .05).modifiers['b'].segments = 6; box(m, e-.4, e+.4, -2.45, -.55, .54, .6, .01)
    for y in (-2.5, -.5): box(plain('hb', 'e4e8e8', .35), e-.44, e+.44, y-.02, y+.02, .5, 1.02, .02)
    for x in (e-.36, e+.36):
        for y in (-2.3, -.7): cyl(m, .02, .4, (x, y, .34), 'z', 0, 20); cyl(plain('wheel', '2a2d30', .5), .07, .04, (x, y, .07), 'x', .006)
    world('lab', .5); hall = ((-1.9, -4.5, 1.5), (.35, 0, 1.12), 28)
elif ID == 'cargo':     # სატვირთო
    w, d, dw = 1.9, 2.6, 1.7; st = metal('raw', 'a6a9aa', .36); P = pal(wall=st, front=st, floor=checker(), door=metal('dgr', '8f9395', .34), door2=metal('dgr', '8f9395', .34), jamb=metal('dgr', '8f9395', .34), lobby=plain('conc', '9b9a95', .85, .6))
    cabin(P, w, d, 2.3, dw, dict(ceil='panel', panels=5, back=4, floors=4, lit='2', floor='2', bumpers=1, warm='fdf6e8', light=1.0, mirror=None, rail=0)); side = True
    floor(plain('cf', '7d7c78', .38, .25), 5, 2, 2); room(plain('cc', '8b8a86', .9, .4), 3.6, -9, 4.4, plain('conc', '9b9a95', .85, .6)); spec = dict(half=4.4, H=3.6)
    y_ = plain('yel', 'f0b400', .5)
    for s in (-1, 1):
        cyl(y_, .055, 1.0, (s*1.45, -.5, .5), 'z', .008)
        for z in (.62, .82): cyl(plain('blk', '151515', .5), .0556, .09, (s*1.45, -.5, z), 'z', 0)
        box(y_, *sorted((s*1.2, s*1.28)), -3.2, -.04, 0, .0015, 0)
    pallet(.32, 1.55); cartons(.32, 1.55, [(-.3, -.18, .146, .5, .36, .4), (.27, -.18, .146, .56, .38, .34), (-.28, .2, .146, .54, .36, .44), (.28, .2, .146, .5, .38, .38), (-.24, 0, .59, .56, .5, .36), (.3, -.02, .53, .46, .42, .3)])
    pallet(-2.75, -.75); cartons(-2.75, -.75, [(-.28, -.15, .146, .54, .4, .42), (.28, -.15, .146, .5, .4, .5), (-.05, .1, .65, .6, .45, .34)], 7)
    for x in (-1.6, 1.6): box(glow('ind', 'fff4e2', 10), x-.08, x+.08, -4.4, -.8, 3.4, 3.44, .002); area((x, -2.6, 3.38), (x, -2.6, 0), .2, 130, (1, .95, .86), 3.4)
    world('warehouse', .5); hall = ((-2.2, -5.0, 1.6), (.1, 0, 1.25), 28)
elif ID == 'home':      # კერძო სახლი
    w, d, dw = .95, 1.1, .8; wd = wood('ash', 'b48d62', 'cba679', 'dfc199'); P = pal(wall=wd, trim=metal('blk', '35373a', .3, None), jamb=plain('jb', '2d2f31', .38, metallic=.6), door=metal('dkd', '55585b', .3), door2=metal('dkd', '55585b', .3), front=metal('dkd', '55585b', .3), cop=metal('blkc', '3a3c3f', .28), floor=planks('pf', 'a3774c', 'b98a5c', '8a6a4c'), lobby=plain('hw', 'e9e4da', .85, .25))
    cabin(P, w, d, 2.15, dw, dict(mirror='full', ceil='spots', panels=2, back=3, floors=4, lit='2', floor='2', grid=(1, 2), warm='ffe0b5', light=1.0)); side = False
    box(planks('pk', 'a87b50', 'bd8f60', '8f6f50'), -4, 4, -8, -.03, -.03, 0, 0); room(plain('hc', 'f3f0ea', .8), 2.8, -7.5, 3.4); 
    for s in (-1, 1): box(plain('sk', 'f4f2ee', .45), *sorted((s*(dw/2+.13), s*3.4)), -.018, 0, 0, .12, .003)
    sofa(-1.75, -1.0, 'a9a294', .35, .72); plant(1.35, -.42, 1.35, 'e6dfd2', 11)
    r = plain('rug', 'c9beaa', .98, .8); box(r, -2.7, -.3, -2.9, -.7, 0, .012, .004)
    f = plain('pic', '26282a', .4); box(f, -2.05, -1.35, -.03, 0, 1.25, 2.1, .003); box(stone('art', 'd9b79a', '7b97a0', '2f3f4a', 1.4, .6), -2.0, -1.4, -.034, -.02, 1.3, 2.05, 0)
    cyl(metal('blk', '35373a', .3, None), .012, 1.5, (-2.72, -.5, .75), 'z', 0, 20); cyl(metal('blk', '35373a', .3, None), .14, .02, (-2.72, -.5, .01), 'z', .003); cyl(glow('shade', 'ffdcae', 3.2), .19, .26, (-2.72, -.5, 1.6), 'z', 0, 48, None, .14)
    l = D.lights.new('p', 'POINT'); l.energy = 28; l.shadow_soft_size = .1; l.color = (1, .78, .5); o = D.objects.new('p', l); C.scene.collection.objects.link(o); o.location = (-2.72, -.5, 1.85)
    area((3.2, -4.6, 1.7), (-.5, -.6, 1), 2.4, 230, (1, .95, .88), 2.2); area((0, -3, 2.75), (0, -3, 0), 2, 40, (1, .92, .82)); world('apartment', .6); hall = ((-1.35, -3.6, 1.45), (-.12, 0, 1.12), 30); spec = dict(half=3.4, H=2.8)
elif ID == 'hotel':     # სასტუმრო, ოფისი
    w, d, dw = 1.6, 1.4, 1.1; bz = metal('bz', '6e5334', .24); lt = metal('bzl', 'b89565', .14, None)
    P = pal(wall=stone('emp', '3b3632', '272320', '75624a', 2.6, .12), trim=lt, jamb=bz, door=bz, door2=bz, front=bz, cop=bz, floor=stone('blk', '24211f', '161413', '6e5f4c', 3, .07), lobby=stone('gr2', '4f4943', '3a3530', '7c6d59', 1.3, .14), tile=(1.3, 1.5))
    cabin(P, w, d, 2.4, dw, dict(mirror='full', ceil='spots', panels=2, back=3, floors=12, lit='7', floor='7', grid=(3, 2), warm='ffdfb4', light=2.4)); side = False
    floor(stone('ff', '6b6259', '544c44', 'a5937a', .6, .06), 1.2); room(plain('bc', '2b2724', .7), 3.0, -8, 3.9, wood('dw', '3b2115', '5d3823', '7a4c30')); spec = dict(half=3.9, H=3.0)
    for s in (-1, 1):
        x = s*1.62; box(lt, x-.04, x+.04, -.09, 0, 1.45, 2.05, .004); box(glow('sc', 'ffd6a0', 14), x-.022, x+.022, -.105, -.088, 1.49, 2.01, .003); area((x, -.14, 1.75), (x, -3, 1.4), .06, 16, (1, .82, .58), .5)
    box(glow('gz', 'ffcf95', 15), -3.8, 3.8, -.1, -.07, 2.994, 2.998, 0); area((0, -.13, 2.97), (0, -.03, 0), 7.6, 70, (1, .8, .56), .04)
    for x in (-2, 0, 2):
        for y in (-1.6, -3.4): spot((x, y, 2.98), 60, .04, (1, .84, .64), 1.5); cyl(glow('dl', 'ffe0b8', 20), .035, .004, (x, y, 2.996), 'z', 0)
    plant(-2.55, -.55, 1.7, '1c1b1a', 21); box(P['lobby'], -3.9, 3.9, -8.1, -8, 0, 3, 0); world('lobby', .15, 1); exp = .55; hall = ((-1.9, -4.2, 1.5), (.12, 0, 1.25), 29)

o_ = doors(P, dw, .96 if VIEW == 'hall' else 1, side, 2.1)
if side:   # ტელესკოპური კარი: ფრთები კედელში იმალება
    pass
if spec: portal(P, dw, .13, num={'city': '5', 'clinic': '3', 'cargo': '2', 'home': '2', 'hotel': '7'}[ID], **spec)
else: portal(P, dw, .13, num=NUM, wall=False)
if VIEW == 'hall':  # კამერა თარაზულად, ვერტიკალები სწორი რჩება
    a, b, l = hall; setup(W, H, SPP, exp); camera((a[0]*.92, a[1]*.94, a[2]), (b[0], b[1], a[2]), l*1.16, (0, -.115 if ID != 'panorama' else -.02))
else:
    setup(W, H, SPP, exp+.15); camera((-w*.17, -.5 if d < 2 else -.2, 1.42), (w*.10, .16+d, 1.42), 18, (0, -.09))
shoot(OUT)
