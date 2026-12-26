"""ნაწილების სტუდიური კადრები: python parts.py W H SPP OUTDIR [id,id]"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
W, H, SPP, OUT = *map(int, sys.argv[1:4]), sys.argv[4]
S = lambda: metal('mach', 'c9cbcc', .2, None); B = lambda: metal('rawsteel', 'a3a6a8', .36, 'x'); K = lambda: plain('kbl', '191b1d', .42, .15); G = lambda: plain('gry', '6d7478', .4, .15, .3)
Y = lambda: plain('ylw', 'f2b400', .36, .12, .3); R = lambda: plain('red', 'b51d14', .36, .12, .3); BL = lambda: plain('blu', '27598c', .36, .12, .3); RB = lambda: plain('rub', '101112', .7, .2); CU = lambda: metal('cu', 'c27a4a', .25, None); PW = lambda: plain('pwh', 'e8e9e8', .4, .1); PCB = lambda: plain('pcb', '0f4a33', .35, 0, .5)
def bolt(x, y, z, ax='z', r=.012, s=1):
    o = {'z': (0, 0, s), 'x': (s, 0, 0), 'y': (0, s, 0)}[ax]; h = r*.9
    p = lambda k: (x+o[0]*k, y+o[1]*k, z+o[2]*k)
    cyl(S(), r*1.7, r*.25, p(r*.12), ax, 0, 32); cyl(S(), r, h, p(r*.25+h/2), ax, .001, 6)
def tube(m, pts, r, res=6):
    c = D.curves.new('c', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 6; c.resolution_u = 24
    s = c.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1)
    for b, p in zip(s.bezier_points, pts): b.co = p; b.handle_left_type = b.handle_right_type = 'AUTO'
    c.use_fill_caps = True; return link(D.objects.new('c', c), m)
def lathe(m, prof, loc, ax='z', seg=96):
    vs, fs, n = [], [], len(prof)
    for i in range(seg):
        a = i/seg*2*math.pi
        for r, z in prof: vs.append((r*math.cos(a), r*math.sin(a), z))
        for j in range(n): fs.append((i*n+j, ((i+1) % seg)*n+j, ((i+1) % seg)*n+(j+1) % n, i*n+(j+1) % n))
    me = D.meshes.new('l'); me.from_pydata(vs, [], fs); o = D.objects.new('l', me); o.location = loc
    o.rotation_euler = {'z': (0, 0, 0), 'x': (0, math.pi/2, 0), 'y': (math.pi/2, 0, 0)}[ax]; link(o, m); smooth(o)
    e = o.modifiers.new('s', 'EDGE_SPLIT'); e.split_angle = .6; return o
def rope(p0, p1, r, strands=8, turns=9):
    """ბაგირი ხვეული ძარღვებით"""
    a, b = Vector(p0), Vector(p1); d = (b-a); L = d.length; u = d.normalized(); v = u.orthogonal().normalized(); w = u.cross(v); m = metal('wire', 'a9abaa', .34, None)
    for k in range(strands):
        c = D.curves.new('r', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r*.40; c.bevel_resolution = 3; s = c.splines.new('POLY'); n = 160; s.points.add(n)
        for i in range(n+1):
            t = i/n; q = k/strands*2*math.pi+t*turns*2*math.pi; p = a+d*t+(v*math.cos(q)+w*math.sin(q))*r*.62; s.points[i].co = (*p, 1)
        c.use_fill_caps = True; link(D.objects.new('r', c), m)
    cyl(plain('core', '5b4a35', .9), r*.35, L, tuple((a+b)/2)).rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
def grooved(m, Rr, w, n, bore=.1, loc=(0, 0, 0), ax='y', depth=.016, spokes=5):
    pr = [(Rr-.06, -w/2), (Rr+.012, -w/2), (Rr+.012, -w/2+.018)]; p = (w-.036)/n
    for i in range(n):
        z = -w/2+.018+i*p; pr += [(Rr, z+p*.12)] + [(Rr-depth*math.sin(math.pi*t/8), z+p*(.12+.76*t/8)) for t in range(1, 8)] + [(Rr, z+p*.88)]
    pr += [(Rr+.012, w/2-.018), (Rr+.012, w/2), (Rr-.06, w/2)]
    lathe(m, pr, loc, ax, 128); hub = lathe(m, [(bore*.5, -w*.55), (bore, -w*.55), (bore, w*.55), (bore*.5, w*.55)], loc, ax)
    for i in range(spokes):
        a = i/spokes*2*math.pi+.3; ln = Rr-.05-bore+.02; mid = bore-.01+ln/2
        if ax == 'y': o = box(m, -ln/2, ln/2, -w*.16, w*.16, -.045, .045, .014); o.location = (loc[0]+mid*math.cos(a), loc[1], loc[2]+mid*math.sin(a)); o.rotation_euler = (0, -a, 0)
    return hub
def terminals(x0, y, z, n, p=.022, m=None):
    for i in range(n): box(m or plain('trm', '3e8f55', .45), x0+i*p, x0+(i+.88)*p, y-.03, y, z-.02, z+.02, .002); cyl(S(), .0045, .003, (x0+(i+.44)*p, y-.031, z), 'y', 0, 16)

def motor():
    lathe(G(), [(.0, -.30), (.27, -.30), (.30, -.27), (.30, .22), (.27, .25), (0, .25)], (0, .12, .52), 'y')
    for i in range(40):
        a = i/40*2*math.pi
        if abs(math.sin(a)+1) > .25: o = box(G(), -.016, .016, -.21, .21, -.003, .003, .001); o.location = (.312*math.cos(a), .10, .52+.312*math.sin(a)); o.rotation_euler = (0, -a, 0)
    grooved(Y(), .24, .20, 6, .07, (0, -.36, .52)); cyl(S(), .045, .95, (0, -.12, .52), 'y', .004)
    lathe(S(), [(.12, -.012), (.335, -.012), (.335, .012), (.12, .012)], (0, -.2, .52), 'y')
    for s in (-1, 1):
        box(R(), *sorted((s*.29, s*.40)), -.27, -.13, .42, .66, .015); cyl(K(), .05, .14, (s*.455, -.2, .56), 'x', .006); bolt(s*.345, -.27, .5, 'y', .012, -1); bolt(s*.345, -.27, .6, 'y', .012, -1)
        box(G(), *sorted((s*.20, s*.33)), -.52, .42, .10, .16, .008); box(K(), *sorted((s*.16, s*.37)), -.56, .46, .0, .10, .008)
        for y in (-.45, -.05, .35): bolt(s*.265, y, .16)
        o = box(G(), *sorted((s*.02, s*.25)), -.52, -.48, .14, .42, .008)
    box(G(), -.24, .24, -.525, -.485, .14, .50, .02); lathe(G(), [(.05, -.03), (.11, -.03), (.11, .03), (.05, .03)], (0, -.5, .52), 'y')
    box(K(), -.13, .13, -.02, .24, .80, .93, .012); [cyl(PW(), .02, .05, (x, -.03, .865), 'y', .004) for x in (-.07, .0, .07)]
    box(S(), -.07, .07, -.021, -.019, .885, .92, 0); box(S(), .301, .304, .02, .16, .47, .56, .001)
    return (1.15, -2.1, 1.05), (0, -.08, .47)
def sheave():
    grooved(B(), .33, .15, 6, .085, (0, 0, .345), depth=.013)
    lathe(S(), [(.043, -.09), (.086, -.09), (.086, .09), (.043, .09)], (0, 0, .345), 'y'); [bolt(.065*math.cos(a), -.085, .345+.065*math.sin(a), 'y', .007, -1) for a in [i*math.pi/3 for i in range(6)]]
    for s in (-1, 1): box(RB(), *sorted((s*.12, s*.2)), -.09, .09, 0, .06, .006)
    return (.75, -1.5, .75), (0, 0, .33)
def ropes():
    for i in range(4): y = i*.05; x = i*.02; rope((-.75, .12+y, .55-i*.008), (.8, .02+y, .035+i*.004), .0135, 8, 13)
    m = B()
    for i in range(5): torus(metal('wire', 'a9abaa', .34, None), .26-(i % 2)*.014, .013, (.24, .42, .013+i*.022))
    rope((-.32, -.20, .032), (.45, -.32, .032), .030, 8, 4); cyl(S(), .037, .05, (-.31, -.2015, .037), 'x', .002)
    return (.35, -1.45, .8), (.05, .05, .11)
def inverter():
    box(plain('inv', '3a3e42', .42, .12), -.15, .15, 0, .2, 0, .52, .008); box(plain('inv2', 'd9dcdc', .4, .1), -.146, .146, -.025, .0, .14, .50, .01)
    box(plain('screen', '040506', .06), -.07, .07, -.032, -.024, .36, .45, .004); text(glow('ld', '9fe8ff', 3), '50.0', .042, (.0, -.0325, .405), (math.pi/2, 0, 0), 0)
    for i, x in enumerate((-.06, -.02, .02, .06)): cyl([plain('grn', '2c9a52', .4), K(), K(), R()][i], .013, .01, (x, -.028, .315), 'y', .002)
    for i in range(9): box(K(), -.1, .1, -.0265, -.02, .165+i*.012, .171+i*.012, 0)
    terminals(-.135, -.0, .085, 12, .0225); terminals(-.135, .0, .035, 8, .034, K())
    for i, c in enumerate((K(), plain('br', '6a3f22', .5), plain('grc', '8f9396', .5), plain('gy', '7fae2e', .5))): tube(c, [(-.11+i*.034, -.02, .03), (-.11+i*.036, -.06, -.0+.012), (-.16+i*.05, -.22-.02*i, .006), (-.30+i*.04, -.36, .006)], .0055)
    for i in range(12): box(B(), -.14+i*.0245, -.137+i*.0245, .02, .19, .519, .54, 0)
    return (.62, -1.25, .55), (-.01, -.03, .255)
def cabinet():
    c = plain('cab', 'c9ccca', .42, .12)
    box(c, -.4, .4, .24, .26, 0, 1.6, 0); [box(c, *sorted((s*.385, s*.4)), 0, .26, 0, 1.6, .003) for s in (-1, 1)]; [box(c, -.4, .4, 0, .26, *z, .003) for z in ((0, .016), (1.584, 1.6))]
    e = D.objects.new('e', None); C.scene.collection.objects.link(e); e.location = (-.4, 0, 0); e.rotation_euler.z = -2.0; box(c, 0, .8, -.02, 0, .004, 1.596, .003, e); box(K(), .73, .755, -.032, -.02, .72, .9, .004, e)
    box(metal('zn', 'b9bdb9', .38, None), -.36, .36, .225, .238, .05, 1.55, .001)
    for z in (.32, .62, .92, 1.22): box(S(), -.34, .34, .195, .225, z-.0175, z+.0175, 0); box(plain('duct', '8b9092', .55), -.34, .34, .16, .225, z+.12, z+.17, .003); [box(K(), -.33+i*.03, -.325+i*.03, .158, .162, z+.13, z+.165, 0) for i in range(22)]
    for i in range(5): x = -.32+i*.09; box(PW(), x, x+.075, .1, .2, .555, .685, .004); box(K(), x+.02, x+.055, .085, .1, .6, .64, .003); terminals(x+.005, .1, .57, 3, .022, K())
    for i in range(10): x = -.32+i*.036; box(PW(), x, x+.034, .13, .2, .875, .965, .003); box([K(), R(), BL()][i % 3], x+.012, x+.022, .112, .13, .91, .935, .002)
    terminals(-.33, .195, .32, 28, .0235, plain('tb', 'b9b39f', .5)); box(plain('inv', '3a3e42', .42, .12), .13, .33, .06, .2, .53, .80, .006); box(plain('screen', '040506', .06), .18, .28, .055, .062, .7, .75, .002); box(plain('inv', '3a3e42', .42, .12), .1, .33, .08, .2, .86, .98, .006)
    box(PCB(), -.32, .1, .19, .195, 1.11, 1.34, .001); [box(K(), -.3+i*.075, -.25+i*.075, .175, .19, 1.2, 1.24, .001) for i in range(5)]; terminals(-.31, .19, 1.13, 17, .0235); box(PW(), .15, .33, .1, .2, 1.13, 1.32, .005)
    cs = [plain('w1', '1f4e8c', .5), plain('w2', 'a32018', .5), K(), plain('gy', '7fae2e', .5)]
    for i in range(14): x = -.31+i*.045; tube(cs[i % 4], [(x, .19, .345), (x+.004, .15, .39), (x, .17, .43)], .0028)
    return (1.35, -3.1, 1.3), (-.12, 0, .76)
def board():
    box(PCB(), -.2, .2, -.13, .13, .012, .0145, .0004); k = plain('chip', '121314', .45)
    for x, y, w, d, h in ((-.05, .02, .044, .044, .004), (.05, .055, .03, .018, .004), (.05, .02, .03, .018, .004), (-.12, .03, .02, .03, .005), (.11, .03, .016, .026, .004), (-.05, -.035, .024, .012, .003), (.0, -.035, .024, .012, .003)):
        box(k, x-w/2, x+w/2, y-d/2, y+d/2, .0145, .0145+h, .0006); n = int(w/.003)
        for i in range(n):
            for s in (-1, 1): X = x-w/2+(i+.5)*w/n; box(S(), X-.0005, X+.0005, *sorted((y+s*d/2, y+s*(d/2+.003))), .0145, .016, 0)
    for i in range(16):
        x = -.185+i*.0165
        box(plain('trm', '3e8f55', .45), x, x+.0155, -.127, -.108, .0145, .0275, .001); cyl(S(), .0035, .001, (x+.008, -.118, .028), 'z', 0, 16)
        box(plain('trm', '3e8f55', .45), x, x+.0155, .108, .127, .0145, .0275, .001); cyl(S(), .0035, .001, (x+.008, .118, .028), 'z', 0, 16)
    for i in range(8): x = -.17+i*.028; box(plain('rel', '2468a8', .4), x, x+.021, -.095, -.068, .0145, .0315, .001)
    for i in range(5): cyl(plain('capb', '1b2b52', .35), .008, .022, (.105+i*.02, -.075, .0255), 'z', .001, 32); cyl(S(), .0074, .0005, (.105+i*.02, -.075, .0368), 'z', 0, 32)
    for i in range(16): cyl(glow('gled', '7dff9a', 6) if i % 3 else glow('rled', 'ff5a3c', 6), .0016, .004, (-.18+i*.0165, .098, .0165), 'z', 0, 12)
    rnd = random.Random(4)
    for i in range(110): x, y = rnd.uniform(-.18, .18), rnd.uniform(-.055, .09); box(S() if i % 2 else k, x, x+.0032, y, y+.0016, .0145, .0156, 0)
    box(plain('lcdf', 'e6e6e2', .4), .13, .19, .05, .095, .0145, .022, .001); box(glow('lcd', '6fb5ff', .8), .135, .185, .057, .088, .022, .0222, 0); [cyl(S(), .006, .012, (x, y, .006), 'z', 0, 6) for x in (-.19, .19) for y in (-.12, .12)]
    return (.22, -.5, .42), (.0, -.005, .01)
def cop():
    box(metal('copst', 'b9bbbc', .2), -.12, .12, 0, .012, 0, 1.18, .003); box(K(), -.1, .1, .012, .06, .03, 1.15, .003); P = pal()
    display(P, 0, 0, 1.05, 'y-', '4', .17, .12)
    for i in range(10): button(P, -.036+(i % 2)*.072, 0, .46+(i//2)*.074, 'y-', str(i+1), i == 3, .021)
    for x, t in ((-.036, '▲'), (.036, '▼')): button(P, x, 0, .36, 'y-', t, False, .021)
    torus(plain('al', 'e0a200', .3), .026, .0032, (0, -.001, .25), 'y'); cyl(plain('alb', 'f2b705', .35), .022, .008, (0, -.002, .25), 'y', .002); text(K(), 'SOS', .014, (0, -.0065, .25), (math.pi/2, 0, 0))
    [cyl(plain('hole', '050505', .9), .0024, .002, (-.03+i*.012, -.0002, .90+j*.012), 'y', 0, 10) for i in range(6) for j in range(4)]; [cyl(S(), .005, .002, (x, -.0005, z), 'y', .0005, 24) for x in (-.105, .105) for z in (.015, 1.165)]
    return (.75, -1.75, .85), (0, 0, .59)
def operator():
    a = B(); box(a, -.8, .8, 0, .006, 0, .24, .001); box(a, -.8, .8, -.05, 0, .235, .241, .001); box(metal('track', 'd2d4d4', .14, None), -.78, .78, -.022, -.012, .06, .085, .002)
    for s in (-1, 1):
        box(G(), *sorted((s*.06, s*.62)), -.034, -.026, -.075, .11, .002)
        for x in (.12, .55): cyl(PW(), .032, .016, (s*x, -.018, .115), 'y', .003); cyl(S(), .012, .03, (s*x, -.024, .115), 'y', .001, 6); cyl(PW(), .016, .014, (s*x, -.018, .045), 'y', .002)
        cyl(K(), .05, .022, (s*.72, -.035, .165), 'y', .003); cyl(S(), .014, .03, (s*.72, -.042, .165), 'y', .001, 6); [bolt(s*x, -.034, -.05, 'y', .007, -1) for x in (.14, .3, .5)]
    for z in (.117, .213): box(RB(), -.72, .72, -.043, -.027, z, z+.0045, 0)
    for i in range(140): box(RB(), -.70+i*.01, -.696+i*.01, -.043, -.027, .1215, .124, 0)
    cyl(G(), .058, .13, (-.6, .07, .165), 'y', .004); box(K(), -.68, -.52, .02, .13, .22, .285, .006); box(plain('inv', '3a3e42', .42, .12), .15, .5, -.06, -.002, .15, .228, .005); terminals(.17, -.06, .165, 13, .0235); box(K(), -.045, .045, -.05, -.034, -.08, .04, .003); [cyl(RB(), .022, .02, (x, -.062, z), 'y', .003) for x in (-.03, .03) for z in (-.05, .01)]
    return (.7, -1.85, .75), (0, 0, .09)
def doors_():
    st = metal('steel', 'c4c6c7')
    for s in (-1, 1):
        x0, x1 = sorted((s*.008, s*.45)); box(st, x0, x1, -.014, .014, .03, 1.5, .003); box(B(), x0+.02, x1-.02, -.004, .004, 1.5, 1.6, .001)
        for x in (x0+.09, x1-.09): cyl(PW(), .034, .018, (x, -.012, 1.585), 'y', .003); cyl(S(), .012, .03, (x, -.02, 1.585), 'y', .001, 6); box(K(), x-.04, x+.04, -.006, .006, .0, .03, .002)
    box(metal('track', 'd2d4d4', .14, None), -.6, .6, -.016, -.006, 1.52, 1.552, .002); box(metal('sill', 'a9abac', .35, 'x'), -.6, .6, -.05, -.01, -.02, .004, .001); box(metal('sill', 'a9abac', .35, 'x'), -.6, .6, .01, .05, -.02, .004, .001); box(K(), -.6, .6, -.012, .012, -.02, -.008, 0)
    return (1.3, -2.9, 1.45), (0, 0, .80)
def curtain():
    for i, (x, r) in enumerate(((-.12, .15), (.12, -.15))):
        e = D.objects.new('e', None); C.scene.collection.objects.link(e); e.location = (x, 0, 0); e.rotation_euler.z = r
        box(metal('anod', '2a2c2f', .34, None), -.018, .018, -.012, .012, 0, 1.0, .002, e); box(plain('win', '2a0705', .08, coat=1), -.012, .012, -.0135, -.011, .02, .98, .0005, e)
        for k in range(30): cyl(glow('ir', 'ff2a14', 5) if k % 3 == 0 else plain('irx', '5a120c', .2), .0028, .001, (0, -.0137, .04+k*.0315), 'y', 0, 12, e)
        tube(RB(), [(x, 0, .0), (x*1.05, -.02, .008), (x*1.6, -.16, .006), (x*.5, -.27, .006), (x*2.1, -.36, .006)], .004)
    return (.45, -1.6, .72), (0, -.04, .48)
def governor():
    lathe(R(), [(.13, -.012), (.17, -.012), (.17, -.02), (.178, -.02), (.170, 0), (.178, .02), (.17, .02), (.17, .012), (.13, .012)], (0, 0, .27), 'y')
    for i in range(5): a = i/5*6.283+.5; o = box(R(), -.055, .055, -.007, .007, -.016, .016, .004); o.location = (.09*math.cos(a), 0, .27+.09*math.sin(a)); o.rotation_euler = (0, -a, 0)
    lathe(R(), [(.012, -.022), (.042, -.022), (.042, .022), (.012, .022)], (0, 0, .27), 'y'); cyl(S(), .013, .15, (0, 0, .27), 'y', .001)
    for s in (-1, 1): o = box(S(), -.05, .05, -.006, .006, -.018, .018, .006); o.location = (s*.07, -.026, .27+s*.045); o.rotation_euler = (0, -.9*s, 0); cyl(CU(), .008, .02, (s*.045, -.03, .27+s*.07), 'y', .001, 24); 
    tube(S(), [(-.06, -.034, .22), (-.02, -.036, .25), (.02, -.036, .29), (.06, -.034, .32)], .005)
    for y in (-.06, .06): box(G(), -.05, .05, y-.005, y+.005, .02, .31, .003); 
    box(G(), -.2, .2, -.09, .09, 0, .02, .003); [bolt(x, y, .02, 'z', .01) for x in (-.17, .17) for y in (-.06, .06)]
    box(Y(), .12, .2, -.05, .0, .02, .12, .006); cyl(K(), .01, .05, (.15, -.025, .14), 'z', .002); box(S(), -.045, .045, -.0665, -.065, .05, .11, .0005)
    rope((-.174, 0, .27), (-.174, 0, -.0+.03), .004, 6, 10); rope((.174, 0, .27), (.174, 0, .13), .004, 6, 5)
    return (.55, -1.05, .55), (0, 0, .20)
def safety():
    for s in (-1, 1):
        x = s*.15; box(R(), *sorted((x-.09, x-.02)), -.06, .06, 0, .22, .008); box(R(), *sorted((x+.02, x+.09)), -.06, .06, 0, .22, .008); box(R(), x-.09, x+.09, .03, .06, 0, .22, .004)
        for q in (-1, 1): o = box(S(), -.007, .007, -.05, .02, -.07, .07, .002); o.location.x = x+q*.0135; o.rotation_euler = (0, q*.05, 0); [box(K(), x+q*.0065-.0008, x+q*.0065+.0008, -.052, -.05, .05+k*.012, .055+k*.012, 0) for k in range(10)]
        [bolt(x+q*.055, -.06, z, 'y', .011, -1) for q in (-1, 1) for z in (.045, .175)]; box(S(), x-.10, x+.10, -.05, -.03, -.0+.0, .012, .002); cyl(S(), .008, .16, (x, -.02, .27), 'z', .001, 24); cyl(K(), .013, .03, (x, -.02, .35), 'z', .002, 6)
    return (.45, -1.05, .5), (0, 0, .15)
def buffer():
    lathe(K(), [(.0, 0), (.13, 0), (.13, .016), (0, .016)], (0, 0, 0)); [bolt(.1*math.cos(a), .1*math.sin(a), .016, 'z', .01) for a in (.78, 2.36, 3.93, 5.5)]
    lathe(Y(), [(0, .016), (.06, .016), (.06, .34), (.066, .345), (.066, .37), (0, .37)], (0, 0, 0)); cyl(S(), .038, .3, (0, 0, .5), 'z', .001, 64); lathe(K(), [(0, .64), (.06, .64), (.06, .66), (.052, .685), (0, .685)], (0, 0, 0))
    pts = []; c = D.curves.new('sp', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = .007; c.bevel_resolution = 5; s = c.splines.new('POLY'); s.points.add(400)
    for i in range(401): t = i/400; q = t*2*math.pi*8; s.points[i].co = (.053*math.cos(q), .053*math.sin(q), .378+t*.255, 1)
    link(D.objects.new('sp', c), S()); cyl(S(), .012, .02, (.0, -.066, .30), 'y', .001, 6); box(S(), -.03, .03, -.0615, -.058, .12, .2, 0)
    return (.5, -1.5, .62), (0, 0, .33)
def limit():
    box(plain('lsw', 'd9dbd9', .4, .1, .2), -.035, .035, -.03, .03, 0, .12, .006); box(K(), -.03, .03, -.033, -.028, .01, .085, .002); cyl(plain('lsw', 'd9dbd9', .4), .022, .03, (0, -.02, .105), 'y', .003); cyl(S(), .009, .03, (0, -.045, .105), 'y', .001, 6)
    o = box(S(), 0, .1, -.003, .003, -.007, .007, .002); o.location = (.03, -.052, .145); o.rotation_euler = (0, -.93, 0); cyl(PW(), .018, .012, (.064, -.062, .190), 'y', .002); cyl(S(), .006, .018, (.064, -.062, .190), 'y', .001, 24)
    cyl(K(), .013, .03, (0, 0, -.012), 'z', .002, 6); tube(RB(), [(0, 0, -.02), (.0, .0, -.05), (-.06, -.02, -.085), (-.2, -.06, -.088)], .0065); [bolt(x, -.033, z, 'y', .0035, -1) for x in (-.024, .024) for z in (.02, .075)]
    return (.2, -.55, .22), (-.005, 0, .055)
def rails():
    m = metal('rail', 'b9bbbc', .2, 'x'); 
    def T(y, z, x0=-.62, x1=.62): box(m, x0, x1, y-.045, y+.045, z, z+.010, .0015); box(m, x0, x1, y-.008, y+.008, z+.009, z+.075, .002)
    T(0, .0); T(.16, .0, -.7, .5); T(.08, .078, -.55, .62)
    p = metal('rawsteel', 'a3a6a8', .36, 'x'); box(p, .5, .74, -.22, -.13, 0, .012, .002); [bolt(x, y, .012, 'z', .008) for x in (.53, .59, .65, .71) for y in (-.2, -.15)]
    return (.95, -1.25, .75), (.02, .02, .05)
def shoes():
    for x, r in ((-.16, .2), (.17, -.35)):
        e = D.objects.new('e', None); C.scene.collection.objects.link(e); e.location = (x, 0, 0); e.rotation_euler.z = r
        box(BL(), -.08, .08, -.07, .07, 0, .014, .003, e); box(BL(), -.045, .045, .02, .045, .012, .19, .004, e)
        for s in (-1, 1): box(BL(), *sorted((s*.018, s*.045)), -.05, .045, .05, .18, .005, e); box(plain('liner', 'd8b23a', .4), *sorted((s*.0085, s*.018)), -.054, .02, .045, .185, .002, e)
        box(plain('liner', 'd8b23a', .4), -.018, .018, .008, .02, .045, .185, .001, e)
        for a in (-.06, .06):
            for b in (-.045, .045): cyl(S(), .009, .012, (a, b, .02), 'z', .001, 6, e)
        if x < 0: cyl(PW(), .03, .07, (0, .01, .225), 'z', .004, 40, e); cyl(R(), .031, .014, (0, .01, .262), 'z', .003, 40, e)
    return (.35, -.95, .55), (0, 0, .10)
def cw():
    f = metal('rawsteel', 'a3a6a8', .36, 'z'); i_ = plain('iron', '4a4d50', .55, .5, .2)
    for s in (-1, 1): box(f, *sorted((s*.40, s*.45)), -.07, .07, 0, 1.5, .003)
    for z in (0, 1.4): box(f, -.45, .45, -.075, -.06, z, z+.1, .002); box(f, -.45, .45, .06, .075, z, z+.1, .002)
    for k in range(13): box(i_, -.395, .395, -.085, .085, .102+k*.076, .102+k*.076+.073, .006); box(K(), -.05, .05, -.0865, -.084, .102+k*.076+.02, .102+k*.076+.05, .004)
    for s in (-1, 1): box(Y(), *sorted((s*.2, s*.26)), -.095, .095, 1.092, 1.115, .003); [box(BL(), s*.425-.035, s*.425+.035, -.05, .05, *z, .004) for z in ((-.05, 0), (1.5, 1.55))]
    for x in (-.09, -.03, .03, .09): cyl(S(), .009, .24, (x, 0, 1.58), 'z', .001, 24); cyl(S(), .016, .016, (x, 0, 1.51), 'z', .001, 6); rope((x, 0, 1.70), (x, 0, 1.9), .008, 8, 3); lathe(S(), [(0, 0), (.011, 0), (.016, .06), (0, .06)], (x, 0, 1.66))
    box(f, -.16, .16, -.06, .06, 1.48, 1.50, .002)
    return (1.6, -3.4, 1.5), (0, 0, .87)
ALL = dict(motor=motor, sheave=sheave, ropes=ropes, inverter=inverter, cabinet=cabinet, board=board, cop=cop, operator=operator, doors=doors_, curtain=curtain, governor=governor, safety=safety, buffer=buffer, limit=limit, rails=rails, shoes=shoes, cw=cw)
for n in (sys.argv[5].split(',') if len(sys.argv) > 5 else ALL):
    reset(); loc, tgt = ALL[n](); C.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in C.scene.objects if o.type in ('MESH', 'CURVE', 'FONT') for c in o.bound_box]
    lo = min(p.z for p in pts); size = max(max(p[i] for p in pts)-min(p[i] for p in pts) for i in range(3))
    tgt = Vector([(max(p[i] for p in pts)+min(p[i] for p in pts))/2 for i in range(3)]); dirv = (Vector(loc)-Vector(ALL[n].__defaults__[0] if ALL[n].__defaults__ else (0, 0, tgt.z))).normalized()
    # ფონი: თეთრი უნაკერო ფურცელი
    q = size; vs = [(x*q*9, -q*5, 0) for x in (-1, 1)]; prof = [(-q*5, 0), (q*1.6, 0)]+[(q*1.6+q*1.2*math.sin(a), q*1.2*(1-math.cos(a))) for a in [i*math.pi/2/14 for i in range(1, 15)]]+[(q*2.8, q*9)]
    v = [(x*q*9, y, z+lo) for y, z in prof for x in (-1, 1)]; me = D.meshes.new('bg'); me.from_pydata(v, [], [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(len(prof)-1)]); smooth(link(D.objects.new('bg', me), plain('paper', 'e9eae8', .55)))
    cam = camera(tuple(tgt+dirv*q*4), tuple(tgt), 62); C.scene.render.resolution_x = W; C.scene.render.resolution_y = H; C.view_layer.update()
    from bpy_extras.object_utils import world_to_camera_view as wv
    for _ in range(4):
        u = [wv(C.scene, cam, p) for p in pts]; x0, x1, y0, y1 = min(a.x for a in u), max(a.x for a in u), min(a.y for a in u), max(a.y for a in u)
        k = max(x1-x0, y1-y0)/.86; d = (cam.location-tgt).length*k; right = cam.matrix_world.to_3x3() @ Vector((1, 0, 0)); up = cam.matrix_world.to_3x3() @ Vector((0, 1, 0)); wd = (cam.location-tgt).length*36/62
        tgt = tgt+right*((x0+x1)/2-.5)*wd+up*((y0+y1)/2-.5)*wd*H/W; look(cam, tuple(tgt+dirv*d), tuple(tgt)); C.view_layer.update()
    area((-q*1.7, -q*1.5, q*2.3), (0, 0, q*.3), q*1.8, 62*q*q, (1, .98, .95)); area((q*2.4, -q*.6, q*1.1), (0, 0, q*.4), q*.6, 22*q*q, (.92, .96, 1), q*2.2); area((0, q*1.2, q*2.5), (0, 0, q*.3), q*1.5, 26*q*q)
    world('studio', .38, .8); setup(W, H, SPP, .4); shoot(f'{OUT}/{n}.png')
