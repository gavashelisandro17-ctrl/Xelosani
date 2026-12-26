"""ლიფტის ფოტორეალისტური სცენები Blender-ისთვის (Cycles). ერთეული: მეტრი, Z ზევით.
კარის სიბრტყე y=0, ფოიე y<0, კაბინა y>0."""
import bpy, math, os, random
from mathutils import Vector
TMP = os.environ.get('LIFT_TMP', '/tmp')
C = bpy.context; D = bpy.data

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MAT.clear()

MAT = {}
def srgb(h):
    c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple((x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4) for x in c) + (1,)

def mat(name, build):
    if name not in MAT:
        m = D.materials.new(name); m.use_nodes = True
        nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        build(nt, b, lambda t, **k: node(nt, t, **k)); MAT[name] = m
    return MAT[name]
def node(nt, t, **k):
    n = nt.nodes.new('ShaderNode'+t)
    for a, v in k.items():
        if a in ('type_',): setattr(n, 'type', v)
        elif hasattr(n, a) and a not in ('Scale',): setattr(n, a, v)
        else: n.inputs[a.replace('_', ' ')].default_value = v
    return n
def ramp(nt, stops):
    r = nt.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(.5)
    for x, (p, c) in zip(e, stops): x.position = p; x.color = c if isinstance(c, tuple) else srgb(c)
    return r
def coords(nt, scale, rot=(0, 0, 0)):
    t = nt.nodes.new('ShaderNodeTexCoord'); m = nt.nodes.new('ShaderNodeMapping')
    g = nt.nodes.new('ShaderNodeNewGeometry')
    m.inputs['Scale'].default_value = scale; m.inputs['Rotation'].default_value = rot
    nt.links.new(g.outputs['Position'], m.inputs['Vector']); return m.outputs[0]

def metal(name, color, rough=.26, brush='z', amt=1):
    def b(nt, p, n):
        p.inputs['Metallic'].default_value = 1; p.inputs['Base Color'].default_value = srgb(color)
        L = nt.links.new
        if brush:
            s = {'z': (420, 420, 3), 'x': (3, 420, 420)}[brush]
            t = nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 1; t.inputs['Detail'].default_value = 3
            L(coords(nt, s), t.inputs['Vector'])
            big = nt.nodes.new('ShaderNodeTexNoise'); big.inputs['Scale'].default_value = 2.2
            L(coords(nt, (1, 1, 1)), big.inputs['Vector'])
            r = nt.nodes.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value = rough-.07*amt; r.inputs['To Max'].default_value = rough+.1*amt
            mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'ADD'
            h = nt.nodes.new('ShaderNodeMath'); h.operation = 'MULTIPLY_ADD'; h.inputs[1].default_value = .12; h.inputs[2].default_value = -.06
            L(big.outputs[0], h.inputs[0]); L(t.outputs[0], r.inputs[0]); L(r.outputs[0], mx.inputs[0]); L(h.outputs[0], mx.inputs[1])
            L(mx.outputs[0], p.inputs['Roughness'])
            bu = nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .05*amt; bu.inputs['Distance'].default_value = .001
            L(t.outputs[0], bu.inputs['Height']); L(bu.outputs[0], p.inputs['Normal'])
        else: p.inputs['Roughness'].default_value = rough
    return mat(name, b)
def plain(name, color, rough=.5, bump=0, coat=0, metallic=0):
    def b(nt, p, n):
        p.inputs['Base Color'].default_value = srgb(color); p.inputs['Roughness'].default_value = rough
        p.inputs['Metallic'].default_value = metallic
        if coat: p.inputs['Coat Weight'].default_value = coat; p.inputs['Coat Roughness'].default_value = .08
        if bump:
            t = nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 1; t.inputs['Detail'].default_value = 6
            nt.links.new(coords(nt, (60, 60, 60)), t.inputs['Vector'])
            u = nt.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .002
            nt.links.new(t.outputs[0], u.inputs['Height']); nt.links.new(u.outputs[0], p.inputs['Normal'])
    return mat(name, b)
def stone(name, base, mid, vein, scale=1.1, rough=.12):
    def b(nt, p, n):
        L = nt.links.new; v = coords(nt, (scale, scale, scale*1.3), (.3, .5, .6))
        a = nt.nodes.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value = 1.6; a.inputs['Detail'].default_value = 9; a.inputs['Distortion'].default_value = 1.4; L(v, a.inputs['Vector'])
        w = nt.nodes.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = 1.1; w.inputs['Detail'].default_value = 7; w.inputs['Distortion'].default_value = 2.2; L(v, w.inputs['Vector'])
        r = ramp(nt, [(.30, mid), (.62, base)]); L(a.outputs[0], r.inputs[0])
        q = ramp(nt, [(.475, (0, 0, 0, 1)), (.5, (1, 1, 1, 1)), (.518, (0, 0, 0, 1))]); L(w.outputs[0], q.inputs[0])
        m = nt.nodes.new('ShaderNodeMix'); m.data_type = 'RGBA'; m.inputs[7].default_value = srgb(vein)
        k = nt.nodes.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; L(q.outputs[0], k.inputs[0]); L(a.outputs[0], k.inputs[1])
        L(k.outputs[0], m.inputs[0]); L(r.outputs[0], m.inputs[6]); L(m.outputs[2], p.inputs['Base Color'])
        p.inputs['Roughness'].default_value = rough
    return mat(name, b)
def terrazzo(name, base, chips, rough=.16):
    def b(nt, p, n):
        L = nt.links.new; v = coords(nt, (1, 1, 1))
        t = nt.nodes.new('ShaderNodeTexVoronoi'); t.inputs['Scale'].default_value = 62; L(v, t.inputs['Vector'])
        s = nt.nodes.new('ShaderNodeSeparateColor'); L(t.outputs['Color'], s.inputs[0])
        r = ramp(nt, [(i/len(chips), c) for i, c in enumerate(chips)]); r.color_ramp.interpolation = 'CONSTANT'; L(s.outputs[0], r.inputs[0])
        g = nt.nodes.new('ShaderNodeMath'); g.operation = 'LESS_THAN'; L(t.outputs['Distance'], g.inputs[0])
        z = nt.nodes.new('ShaderNodeMapRange'); z.inputs['To Min'].default_value = .1; z.inputs['To Max'].default_value = .46; L(s.outputs[1], z.inputs[0]); L(z.outputs[0], g.inputs[1])
        m = nt.nodes.new('ShaderNodeMix'); m.data_type = 'RGBA'; m.inputs[6].default_value = srgb(base)
        L(g.outputs[0], m.inputs[0]); L(r.outputs[0], m.inputs[7]); L(m.outputs[2], p.inputs['Base Color']); p.inputs['Roughness'].default_value = rough
    return mat(name, b)
def wood(name, a, bb, c, axis='z', rough=.34):
    def b(nt, p, n):
        L = nt.links.new
        s = {'z': (13, 13, .42), 'x': (.42, 13, 13), 'y': (13, .42, 13)}[axis]
        v = coords(nt, s)
        t = nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 1.2; t.inputs['Detail'].default_value = 5; t.inputs['Distortion'].default_value = .9; L(v, t.inputs['Vector'])
        w = nt.nodes.new('ShaderNodeMath'); w.operation = 'PINGPONG'; w.inputs[1].default_value = .085; L(t.outputs[0], w.inputs[0])
        k = nt.nodes.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = 11.7; L(w.outputs[0], k.inputs[0])
        f = nt.nodes.new('ShaderNodeTexNoise'); f.inputs['Scale'].default_value = 22; f.inputs['Detail'].default_value = 2; L(v, f.inputs['Vector'])
        h = nt.nodes.new('ShaderNodeMath'); h.operation = 'MULTIPLY_ADD'; h.inputs[1].default_value = .55; L(k.outputs[0], h.inputs[0])
        e = nt.nodes.new('ShaderNodeMath'); e.operation = 'MULTIPLY'; e.inputs[1].default_value = .5; L(f.outputs[0], e.inputs[0]); L(e.outputs[0], h.inputs[2])
        r = ramp(nt, [(.12, a), (.5, bb), (.86, c)]); L(h.outputs[0], r.inputs[0]); L(r.outputs[0], p.inputs['Base Color'])
        p.inputs['Roughness'].default_value = rough; p.inputs['Coat Weight'].default_value = .25; p.inputs['Coat Roughness'].default_value = .2
        u = nt.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = .08; u.inputs['Distance'].default_value = .001; L(f.outputs[0], u.inputs['Height']); L(u.outputs[0], p.inputs['Normal'])
    return mat(name, b)
def planks(name, a, b_, c):
    """პარკეტი: ფიცრის ნაკერები ცალკე გეომეტრიის გარეშე"""
    def b(nt, p, n):
        L = nt.links.new
        br = nt.nodes.new('ShaderNodeTexBrick'); br.inputs['Scale'].default_value = 1; br.inputs['Brick Width'].default_value = 1.6; br.inputs['Row Height'].default_value = .14; br.inputs['Mortar Size'].default_value = .0012
        br.inputs['Color1'].default_value = srgb(a); br.inputs['Color2'].default_value = srgb(b_); br.inputs['Mortar'].default_value = srgb('2a1a10'); L(coords(nt, (1, 1, 1)), br.inputs['Vector'])
        t = nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 1.4; t.inputs['Detail'].default_value = 6; t.inputs['Distortion'].default_value = 1; L(coords(nt, (.7, 16, 1)), t.inputs['Vector'])
        r = ramp(nt, [(.32, c), (.62, (1, 1, 1, 1))]); L(t.outputs[0], r.inputs[0])
        m = nt.nodes.new('ShaderNodeMix'); m.data_type = 'RGBA'; m.blend_type = 'MULTIPLY'; m.inputs[0].default_value = .6; L(br.outputs[0], m.inputs[6]); L(r.outputs[0], m.inputs[7]); L(m.outputs[2], p.inputs['Base Color'])
        p.inputs['Roughness'].default_value = .32
    return mat(name, b)
def glass(name='glass', tint='f2fbf8', rough=0):
    def b(nt, p, n):
        p.inputs['Base Color'].default_value = srgb(tint); p.inputs['Roughness'].default_value = rough
        p.inputs['Transmission Weight'].default_value = 1; p.inputs['IOR'].default_value = 1.45
        # ჩრდილის სხივებისთვის გამჭვირვალე, რომ სინათლე თავისუფლად გავიდეს
        lp = nt.nodes.new('ShaderNodeLightPath'); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader')
        o = next(x for x in nt.nodes if x.type == 'OUTPUT_MATERIAL'); o2 = nt.nodes.new('ShaderNodeMath'); o2.operation = 'MAXIMUM'
        nt.links.new(lp.outputs['Is Shadow Ray'], o2.inputs[0]); nt.links.new(lp.outputs['Is Diffuse Ray'], o2.inputs[1])
        nt.links.new(o2.outputs[0], mx.inputs[0]); nt.links.new(p.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], o.inputs[0])
    return mat(name, b)
def glow(name, color, power):
    def b(nt, p, n):
        p.inputs['Base Color'].default_value = (0, 0, 0, 1); p.inputs['Emission Color'].default_value = srgb(color); p.inputs['Emission Strength'].default_value = power
    return mat(name, b)
def checker(name='tread'):
    def b(nt, p, n):
        L = nt.links.new; p.inputs['Metallic'].default_value = 1; p.inputs['Base Color'].default_value = srgb('9ba0a3'); p.inputs['Roughness'].default_value = .38
        hs = []
        for rot, off in ((.785, 0), (-.785, .5)):
            m = coords(nt, (22, 22, 1), (0, 0, 0)); 
            s = nt.nodes.new('ShaderNodeVectorMath'); s.operation = 'ADD'; s.inputs[1].default_value = (off, off, 0); L(m, s.inputs[0])
            f = nt.nodes.new('ShaderNodeVectorMath'); f.operation = 'FRACTION'; L(s.outputs[0], f.inputs[0])
            c = nt.nodes.new('ShaderNodeMapping'); c.vector_type = 'TEXTURE'; c.inputs['Location'].default_value = (.5, .5, 0); c.inputs['Rotation'].default_value = (0, 0, rot); c.inputs['Scale'].default_value = (.40, .11, 1); L(f.outputs[0], c.inputs[0])
            z = nt.nodes.new('ShaderNodeVectorMath'); z.operation = 'MULTIPLY'; z.inputs[1].default_value = (1, 1, 0); L(c.outputs[0], z.inputs[0])
            l = nt.nodes.new('ShaderNodeVectorMath'); l.operation = 'LENGTH'; L(z.outputs[0], l.inputs[0])
            r = nt.nodes.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = 1; r.inputs['From Max'].default_value = .6; L(l.outputs['Value'], r.inputs[0]); hs.append(r)
        x = nt.nodes.new('ShaderNodeMath'); x.operation = 'MAXIMUM'; L(hs[0].outputs[0], x.inputs[0]); L(hs[1].outputs[0], x.inputs[1])
        u = nt.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = 1; u.inputs['Distance'].default_value = .003; L(x.outputs[0], u.inputs['Height']); L(u.outputs[0], p.inputs['Normal'])
    return mat(name, b)

# ---------- გეომეტრია ----------
def link(o, m=None, parent=None):
    C.scene.collection.objects.link(o)
    if m: o.data.materials.append(m)
    if parent: o.parent = parent
    return o
def bevel(o, w, seg=2):
    if w: b = o.modifiers.new('b', 'BEVEL'); b.width = w; b.segments = seg; b.limit_method = 'ANGLE'; b.harden_normals = False
    return o
def smooth(o):
    for p in o.data.polygons: p.use_smooth = True
    return o
def box(m, x0, x1, y0, y1, z0, z1, bv=.002, parent=None):
    me = D.meshes.new('box'); w, d, h = (x1-x0)/2, (y1-y0)/2, (z1-z0)/2
    v = [(x*w, y*d, z*h) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    me.from_pydata(v, [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
    o = D.objects.new('box', me); o.location = ((x0+x1)/2, (y0+y1)/2, (z0+z1)/2); link(o, m, parent)
    return bevel(o, min(bv, w*.9, d*.9, h*.9))
def cyl(m, r, h, loc, axis='z', bv=.001, seg=48, parent=None, r2=None):
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    me = D.meshes.new('cyl'); bm.to_mesh(me); bm.free(); o = D.objects.new('cyl', me); o.location = loc
    o.rotation_euler = {'z': (0, 0, 0), 'x': (0, math.pi/2, 0), 'y': (math.pi/2, 0, 0)}[axis]
    link(o, m, parent); smooth(o); bevel(o, bv); e = o.modifiers.new('e', 'WEIGHTED_NORMAL'); return o
def torus(m, R, r, loc, axis='z', parent=None, seg=64):
    import math as M
    vs, fs, k = [], [], 14
    for i in range(seg):
        a = i/seg*2*M.pi
        for j in range(k):
            b = j/k*2*M.pi; vs.append(((R+r*M.cos(b))*M.cos(a), (R+r*M.cos(b))*M.sin(a), r*M.sin(b)))
            fs.append((i*k+j, ((i+1) % seg)*k+j, ((i+1) % seg)*k+(j+1) % k, i*k+(j+1) % k))
    me = D.meshes.new('t'); me.from_pydata(vs, [], fs); o = D.objects.new('t', me); o.location = loc
    o.rotation_euler = {'z': (0, 0, 0), 'x': (0, math.pi/2, 0), 'y': (math.pi/2, 0, 0)}[axis]; link(o, m, parent); return smooth(o)
FONT = None
def text(m, s, size, loc, rot, depth=.0004, parent=None):
    c = D.curves.new('txt', 'FONT'); c.body = s; c.size = size; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.extrude = depth
    p = TMP+'/num.ttf'; c.font = D.fonts.load(p, check_existing=True)
    o = D.objects.new('txt', c); o.location = loc; o.rotation_euler = rot; link(o, m, parent); return o
def arrow(m, size, loc, rot, up=True, parent=None):
    s = 1 if up else -1; me = D.meshes.new('a'); me.from_pydata([(-size, -size*.8*s, 0), (size, -size*.8*s, 0), (0, size*.8*s, 0)], [], [(0, 1, 2)])
    o = D.objects.new('a', me); o.location = loc; o.rotation_euler = rot; return link(o, m, parent)
def area(loc, target, size, power, color=(1, .95, .88), sy=None, cam=False):
    l = D.lights.new('a', 'AREA'); l.size = size; l.energy = power; l.color = color
    if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    o = D.objects.new('a', l); C.scene.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = cam; return o
def spot(loc, power, r=.035, color=(1, .9, .76), angle=1.6):
    l = D.lights.new('s', 'SPOT'); l.energy = power; l.shadow_soft_size = r; l.spot_size = angle; l.spot_blend = .7; l.color = color
    o = D.objects.new('s', l); C.scene.collection.objects.link(o); o.location = loc; return o
def world(hdri, strength=1, rot=0, flat=None):
    w = D.worlds.new('w'); C.scene.world = w; w.use_nodes = True; nt = w.node_tree
    bg = next(n for n in nt.nodes if n.type == 'BACKGROUND'); bg.inputs[1].default_value = strength
    if flat: bg.inputs[0].default_value = srgb(flat); return
    e = nt.nodes.new('ShaderNodeTexEnvironment'); e.image = D.images.load(f'{TMP}/hdri/{hdri}.exr'); m = nt.nodes.new('ShaderNodeMapping'); t = nt.nodes.new('ShaderNodeTexCoord')
    m.inputs['Rotation'].default_value = (0, 0, rot); nt.links.new(t.outputs['Generated'], m.inputs[0]); nt.links.new(m.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], bg.inputs[0])

# ---------- ლიფტის დეტალები ----------
def button(P, x, y, z, face, label, lit=False, r=.019, ring=None):
    """face: 'x-' კედელზე მარჯვნივ, 'y-' ფასადზე"""
    dx = face == 'x-'; ax = 'x' if dx else 'y'; off = lambda d: (x-d, y, z) if dx else (x, y-d, z)
    rot = (math.pi/2, 0, -math.pi/2) if dx else (math.pi/2, 0, 0)
    torus(ring or P['trim'], r+.0035, .0028, off(.001), ax)
    cyl(plain('cap', 'd8d6d0', .35), r, .007, off(.002), ax, .0015)
    torus(glow('halo', 'ffd9a0', 9) if lit else plain('haloOff', '8a867e', .3), r-.003, .0011, off(.0056), ax)
    if label in ('▲', '▼'): arrow(P['ink'], r*.42, off(.0062), rot, label == '▲')
    else: text(glow('halo', 'ffd9a0', 9) if lit else P['ink'], label, r*1.0, off(.0060), rot)

def display(P, x, y, z, face, s, w=.13, h=.1, col='ff9d3c'):
    dx = face == 'x-'; rot = (math.pi/2, 0, -math.pi/2) if dx else (math.pi/2, 0, 0)
    k = plain('screen', '040506', .06)
    if dx: box(k, x-.004, x+.002, y-w/2, y+w/2, z-h/2, z+h/2, .001)
    else: box(k, x-w/2, x+w/2, y-.004, y+.002, z-h/2, z+h/2, .001)
    g = glow('led'+col, col, 5); o = .0048
    p = lambda u: (x-o, y-u, z) if dx else (x+u, y-o, z)
    text(g, s, h*.78, p(w*.14), rot, 0); arrow(g, h*.16, p(-w*.26), rot)

def cabin(P, w, d, h, door, style):
    """w, d, h – კაბინის ზომა; კედლები პანელებად, ნაკერებით"""
    y0, y1 = .16, .16+d; X = w/2; k = P['dark']
    box(P['floor'], -X, X, y0-.03, y1, -.03, 0, 0)
    gap = .006; T = .02
    n = style.get('panels', 3); pw = d/n
    for s in (-1, 1):
        if style.get('glass'):
            box(glass(), s*X, s*(X+.012), y0+.05, y1-.03, .12, h-.1, 0)
            for yy in (y0+.03, y1-.03): box(P['frame'], *sorted((s*(X-.02), s*(X+.03))), yy-.025, yy+.025, 0, h, .003)
            for zz in ((0, .12), (h-.1, h)): box(P['frame'], *sorted((s*(X-.01), s*(X+.03))), y0, y1, *zz, .003)
        else:
            box(k, *sorted((s*(X+.012), s*(X+.04))), y0-.02, y1+.04, 0, h, 0)
            for i in range(n):
                a, b = y0+i*pw+gap/2, y0+(i+1)*pw-gap/2
                if style.get('dado'):
                    box(P['low'], *sorted((s*X, s*(X+T))), a, b, .1, .98, .002); box(P['wall'], *sorted((s*X, s*(X+T))), a, b, .99, h, .002)
                else: box(P['wall'], *sorted((s*X, s*(X+T))), a, b, .1, h, .002)
            box(P['trim'], *sorted((s*(X-.004), s*(X+.02))), y0, y1, 0, .095, .002)
    # უკანა კედელი
    if style.get('glass'):
        box(glass(), -X, X, y1, y1+.012, .12, h-.1, 0)
        for zz in ((0, .12), (h-.1, h)): box(P['frame'], -X, X, y1-.01, y1+.03, *zz, .003)
    else:
        box(k, -X-.04, X+.04, y1+.012, y1+.04, 0, h, 0); m = style.get('back', 3); bw = w/m
        for i in range(m):
            a, b = -X+i*bw+gap/2, -X+(i+1)*bw-gap/2
            mir = style.get('mirror') == 'full' and i == m//2 or style.get('mirror') == 'half'
            mm = metal('mirror', 'f1f3f2', .012, None)
            if style.get('mirror') == 'half': box(P['wall'], a, b, y1, y1+T, .1, .98, .002); box(mm, a, b, y1, y1+T, .99, h, .001)
            elif style.get('dado'): box(P['low'], a, b, y1, y1+T, .1, .98, .002); box(P['wall'], a, b, y1, y1+T, .99, h, .002)
            else: box(mm if mir else P['wall'], a, b, y1, y1+T, .1, h, .002)
        box(P['trim'], -X, X, y1-.004, y1+.02, 0, .095, .002)
    # მოაჯირი
    if style.get('rail', 1):
        zr = .92; r = .019; q = .06
        def rail(a, b, ax, wall):
            c = [(a[i]+b[i])/2 for i in range(3)]; L = max(abs(a[i]-b[i]) for i in range(3)); cyl(P['trim'], r, L, c, ax, .004)
            for t in (.14, .86):
                p = [a[i]+(b[i]-a[i])*t for i in range(3)]; g = [p[i]+wall[i]*q/2 for i in range(3)]
                cyl(P['trim'], .008, q, g, 'x' if wall[0] else 'y', 0); e = [p[i]+wall[i]*(q-.004) for i in range(3)]; cyl(P['trim'], .024, .008, e, 'x' if wall[0] else 'y', .001)
        rail((-X+.12, y1-q, zr), (X-.12, y1-q, zr), 'x', (0, 1, 0)); rail((-X+q, y0+.22, zr), (-X+q, y1-.12, zr), 'y', (-1, 0, 0))
        if style.get('bumpers'):
            for s in (-1, 1):
                for z in (.32, .62): box(plain('bump', '20242a', .55), *sorted((s*(X-.045), s*X)), y0+.1, y1-.05, z-.07, z+.07, .02)
    # ჭერი
    c = style.get('ceil', 'spots'); warm = style.get('warm', 'ffe2bd')
    box(P['ceil'], -X-.03, X+.03, y0-.02, y1+.03, h+.05, h+.09, 0)
    pwr = style.get('light', 1)
    if c == 'spots':
        box(P['ceil'], -X+.05, X-.05, y0+.05, y1-.05, h-.02, h+.01, .003)
        nx, ny = style.get('grid', (2, 2))
        for i in range(nx):
            for j in range(ny):
                x = (i-(nx-1)/2)*w/(nx+.25); y = y0+d/2+(j-(ny-1)/2)*d/(ny+.25)
                torus(P['trim'], .04, .005, (x, y, h-.021)); cyl(glow('bulb'+warm, warm, 26), .034, .004, (x, y, h-.021), 'z', 0)
                spot((x, y, h-.04), 26*pwr, .03, srgb(warm)[:3], 2.3)
        for s in (-1, 1): box(glow('cove'+warm, warm, 7*pwr), *sorted((s*(X-.045), s*(X-.012))), y0+.05, y1-.05, h+.03, h+.036, 0)
    else:
        m = .1; box(P['trim'], -X, X, y0, y1, h, h+.02, .002)
        box(glow('panel'+warm, warm, 6.5*pwr), -X+m, X-m, y0+m, y1-m, h-.006, h+.003, 0)
    # პანელი ღილაკებით: მარჯვენა კედელზე
    cy = y0+min(.46, d*.36); hw = .115; xx = X-.006
    box(P['cop'], xx-.004, X+.01, cy-hw, cy+hw, .78, 1.98, .003); f = 'x-'; x = xx-.004
    display(P, x, cy, 1.82, f, style.get('floor', '5'), .15, .105)
    fl = style.get('floors', 9); rows = math.ceil(fl/2); st = .063
    for i in range(fl):
        r_, c_ = divmod(i, 2); button(P, x, cy+(.034 if c_ == 0 else -.034), 1.21+(r_)*st, f, str(i+1), str(i+1) == style.get('lit', '5'))
    for i, t in enumerate(('▲', '▼')): button(P, x, cy+(.034 if i == 0 else -.034), 1.1, f, t)
    torus(plain('al', 'e0a200', .3), .0225, .003, (x-.001, cy, 1.0), 'x'); cyl(plain('alb', 'f2b705', .35), .019, .007, (x-.002, cy, 1.0), 'x', .0015)
    for i in range(5):
        for j in range(5): cyl(plain('hole', '050505', .9), .0022, .002, (x-.0002, cy-.024+i*.012, 1.66+j*.01-.02), 'x', 0, 10)
    # ზღურბლი და წინა დგარები
    for s in (-1, 1): box(P['front'], *sorted((s*(door/2+.004), s*X)), y0-.035, y0, 0, h, .002)
    box(P['front'], -door/2-.004, door/2+.004, y0-.035, y0, 2.1, h, .002)
    for (a, b) in ((.085, .155), (-.03, .055)):
        box(P['sill'], -door/2-.08, door/2+.08, a, b, -.03, .001, .001)
        for t in (.3, .7): v = a+(b-a)*t; box(k, -door/2-.08, door/2+.08, v-.003, v+.003, -.001, .0016, 0)

def doors(P, door, k, side=False, hh=2.1, vision=False):
    """k: 0 დაკეტილი, 1 ღია"""
    obs = []
    for lay, (yy, m) in enumerate(((.02, P['door']), (.105, P['door2']))):
        if side:
            for i in range(2):
                a = -door/2+i*door/2; e = D.objects.new('e', None); C.scene.collection.objects.link(e)
                box(m, a, a+door/2+.02, yy-.012+i*.028, yy+.012+i*.028, .004, hh, .002, e); e.location.x = -k*door*(.5+.5*i); obs.append(e)
        else:
            for s in (-1, 1):
                e = D.objects.new('e', None); C.scene.collection.objects.link(e)
                if vision:
                    q = door/2
                    lo, hi = sorted((0, s*q))
                    box(m, lo, lo+.05, yy-.012, yy+.012, .004, hh, .002, e); box(m, hi-.05, hi, yy-.012, yy+.012, .004, hh, .002, e)
                    box(m, lo, hi, yy-.012, yy+.012, .004, .12, .002, e); box(m, lo, hi, yy-.012, yy+.012, hh-.08, hh, .002, e); box(glass(), lo+.04, hi-.04, yy-.005, yy+.005, .1, hh-.06, 0, e)
                else: box(m, *sorted((s*.0008, s*(door/2+.012))), yy-.012, yy+.012, .004, hh, .002, e)
                e.location.x = s*k*door/2; obs.append(e)
    return obs

def portal(P, door, jamb=.13, hh=2.1, deep=.06, num='5', wall=True, half=4, H=3.1, plate=True, wy=0):
    """ფოიეს კედელი ღიობით + პორტალი"""
    a = door/2; W = P['lobby']
    if wall:
        t = wy; tile = P.get('tile')
        if tile:
            tw, th = tile; g = .003
            nx = math.ceil(half/tw)+1; zs = [i*th for i in range(math.ceil(H/th))]
            for i in range(-nx, nx+1):
                for z in zs:
                    x0, x1, z1 = i*tw-tw/2+g/2, i*tw+tw/2-g/2, min(z+th-g, H)
                    if x1 <= -half or x0 >= half: continue
                    if z < hh+jamb and x0 < a+jamb and x1 > -a-jamb:
                        if x0 < -a-jamb+.01: box(W, x0, -a-jamb+.01, t, t+.03, z, z1, .0015)
                        if x1 > a+jamb-.01: box(W, a+jamb-.01, x1, t, t+.03, z, z1, .0015)
                        if z1 > hh+jamb: box(W, max(x0, -a-jamb), min(x1, a+jamb), t, t+.03, hh+jamb-.01, z1, .0015)
                    else: box(W, x0, x1, t, t+.03, z, z1, .0015)
            for s in (-1, 1): box(P['dark'], *sorted((s*(a+jamb-.01), s*half)), t+.028, t+.05, 0, H, 0)
            box(P['dark'], -a-jamb, a+jamb, t+.028, t+.05, hh+jamb-.01, H, 0)
        else:
            for s in (-1, 1): box(W, *sorted((s*(a+jamb-.01), s*half)), t, t+.05, 0, H, 0)
            box(W, -a-jamb, a+jamb, t, t+.05, hh+jamb-.01, H, 0)
    J = P['jamb']; f = wy-.022
    for s in (-1, 1):
        box(J, *sorted((s*a, s*(a+jamb))), f, f+.03, 0, hh+jamb, .003); box(J, *sorted((s*a, s*(a+.012))), f+.02, wy+.0+deep-.045, 0, hh, .001)
    box(J, -a, a, f, f+.03, hh, hh+jamb, .003); box(J, -a, a, f+.02, .008, hh, hh+.012, .001)
    display(P, 0, f, hh+jamb/2, 'y-', num, .2, min(.092, jamb*.72))
    bx = a+jamb+.17
    box(P['cop'], bx-.05, bx+.05, wy-.012, wy+.002, .98, 1.24, .003)
    button(P, bx, wy-.012, 1.15, 'y-', '▲', True, .021); button(P, bx, wy-.012, 1.07, 'y-', '▼', False, .021)

# ---------- გარემოს ნივთები ----------
def plant(x, y, h=1.5, pot='e9e6df', seed=1):
    rnd = random.Random(seed); leaf = plain('leaf', '274d2a', .38, coat=.3); leaf2 = plain('leaf2', '3c6a35', .42, coat=.2)
    cyl(plain('pot'+pot, pot, .5, .1), .14, .42, (x, y, .21), 'z', .012, 64, r2=.19); cyl(plain('soil', '2a1d14', .95), .172, .01, (x, y, .405), 'z', 0)
    for i in range(6):
        a = rnd.random()*6.28; r = rnd.random()*.05; cyl(plain('stem', '55452c', .8), .008, h*.55, (x+r*math.cos(a), y+r*math.sin(a), .4+h*.27), 'z', 0, 10)
    N, M_ = 9, 5
    for i in range(54):
        a = i*2.399+rnd.random()*.5; L = .30+.24*rnd.random(); wd = .065+.03*rnd.random(); z0 = .5+(h-.5)*(i/54)**.8; tilt = 1.15-1.0*(i/54)+rnd.random()*.3
        vs, fs = [], []
        for u in range(N+1):
            t = u/N; ww = wd*math.sin(math.pi*min(t*.93+.06, 1))**.75; bend = tilt+t*1.15; 
            rr = .04+L*(t*math.cos(max(0, 1.35-bend))*1.0); zz = z0+L*(t*.75-t*t*(.35+.5*tilt))
            for v in range(M_):
                s = (v/(M_-1)-.5)*2; vs.append((x+rr*math.cos(a)-s*ww*math.sin(a), y+rr*math.sin(a)+s*ww*math.cos(a), zz+abs(s)*ww*.35))
        for u in range(N):
            for v in range(M_-1): k = u*M_+v; fs.append((k, k+1, k+M_+1, k+M_))
        me = D.meshes.new('l'); me.from_pydata(vs, [], fs); smooth(link(D.objects.new('l', me), leaf if i % 3 else leaf2))

def sofa(x, y, col='4a4f55', rot=0, w=.8):
    e = D.objects.new('sofa', None); C.scene.collection.objects.link(e); e.location = (x, y, 0); e.rotation_euler.z = rot; m = plain('fab'+col, col, .95, .5); k = plain('leg', '1a1a1a', .3, metallic=1)
    for a in ((-w/2, w/2, -.36, .34, .18, .40), (-w/2, w/2, .22, .42, .3, .82), (-w/2-.1, -w/2+.03, -.38, .42, .18, .6), (w/2-.03, w/2+.1, -.38, .42, .18, .6)):
        o = box(m, *a, .05, e); o.modifiers['b'].segments = 6; smooth(o)
    for i in (-1, 1):
        for j in (-1, 1): cyl(k, .012, .2, (i*w*.45, j*.3, .1), 'z', 0, 16, e)

def cartons(x, y, items, seed=2):
    rnd = random.Random(seed); m = plain('carton', 'a9794c', .85, .3); t = plain('tape', 'c9a573', .3)
    for (dx, dy, z, w, d, h) in items:
        e = D.objects.new('c', None); C.scene.collection.objects.link(e); e.location = (x+dx, y+dy, z); e.rotation_euler.z = rnd.uniform(-.07, .07)
        box(m, -w/2, w/2, -d/2, d/2, 0, h, .004, e); box(t, -.025, .025, -d/2-.0006, d/2+.0006, h*.7, h+.0008, 0, e)
def pallet(x, y, w=1.2, d=.8):
    m = wood('pal', '8a6a43', 'b28d5c', 'cfae7c', 'x', .8)
    for i in range(6): box(m, x-w/2, x+w/2, y-d/2+i*.142, y-d/2+i*.142+.095, .122, .144, .003)
    for i in (-1, 0, 1):
        box(m, x+i*(w/2-.05)-.05, x+i*(w/2-.05)+.05, y-d/2, y+d/2, .1, .122, .003)
        for j in (-1, 0, 1): box(m, x+i*(w/2-.05)-.05, x+i*(w/2-.05)+.05, y+j*(d/2-.06)-.06, y+j*(d/2-.06)+.06, .02, .1, .003)

# ---------- კამერა და რენდერი ----------
def camera(loc, target, lens=28, shift=(0, 0), fstop=None, focus=None):
    c = D.cameras.new('c'); c.lens = lens; c.shift_x, c.shift_y = shift; c.clip_start = .01
    if fstop: c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = focus or (Vector(target)-Vector(loc)).length
    o = D.objects.new('c', c); C.scene.collection.objects.link(o); C.scene.camera = o; look(o, loc, target); return o
def look(o, loc, target):
    o.location = loc; o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
def setup(w, h, spp=96, exposure=0, transparent=False, bounces=8):
    s = C.scene; s.render.engine = 'CYCLES'; s.render.resolution_x = w; s.render.resolution_y = h; c = s.cycles
    c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces = bounces; c.diffuse_bounces = 3; c.glossy_bounces = 5; c.transmission_bounces = 8; c.transparent_max_bounces = 12
    c.sample_clamp_indirect = 6; c.caustics_reflective = False; c.caustics_refractive = False; c.blur_glossy = .6
    s.render.use_persistent_data = True; s.render.film_transparent = transparent
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = exposure
    s.render.image_settings.file_format = 'PNG'
def shoot(path):
    C.scene.render.filepath = path; bpy.ops.render.render(write_still=True)

STEEL = dict(
    wall=lambda: metal('steel', 'c4c6c7'), trim=lambda: metal('polish', 'd5d6d6', .12, None), btn=lambda: metal('btn', 'dcdcdb', .22, None),
    ink=lambda: plain('ink', '101112', .5), dark=lambda: plain('dark', '0c0d0e', .7), frame=lambda: metal('frame', '6f7376', .3),
    floor=lambda: stone('granite', '3a3b3d', '232426', '77797b', 2.2, .14), ceil=lambda: plain('ceil', 'e9e8e4', .4),
    cop=lambda: metal('cop', 'b9bbbc', .2), front=lambda: metal('steel', 'c4c6c7'), sill=lambda: metal('sill', 'a9abac', .35, 'x'),
    door=lambda: metal('steel', 'c4c6c7'), door2=lambda: metal('steel', 'c4c6c7'), jamb=lambda: metal('jamb', 'aeb1b3', .22),
    lobby=lambda: stone('lob', 'e8e4dc', 'd6d0c5', 'a79f92', .8, .16), low=lambda: metal('steel', 'c4c6c7'))
def pal(**k):
    P = {a: b() for a, b in STEEL.items()}; P.update(k); return P
