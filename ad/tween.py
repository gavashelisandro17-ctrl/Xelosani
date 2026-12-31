"""შუალედური კადრები სცენის ზუსტი გეომეტრიით.
რენდერი:    hero.py 720 1280 20 T 0,1,…,40          (ფერი, t000.png…)
გეომეტრია:  hero.py 720 1280 1 G 0,0.333,…,40 geo    (თითო პიქსელის წერტილი, gNNNN.exr, ნომერი = კადრი × 6)
აწყობა:     tween.py T G F [ნაწილი/სულ]   (121 კადრი 1080×1920, 001.jpg…)
ფერის ზოგი კადრი შეიძლება აკლდეს: შუალედი უახლოესი ორიდან აიწყობა. 0–18 ყველა სჯობს, მერე ყოველი მეორე კმარა."""
import cv2, numpy as np, OpenEXR, sys, os
W, H, DW = 720, 1280, 1.1
cv2.setNumThreads(1)
e = lambda t: t*t*(3-2*t); cl = lambda t: max(0., min(1., t))
def cam(f):  # იგივე მოძრაობა, რაც render/hero.py-ში
    t = f/40; return dict(y=-4.6+4.75*e(cl(t/.97)), F=(32-9*e(cl((t-.35)/.6)))/36*H, k=e(cl((t-.04)/.42))*DW/2)
TH = np.arctan(.03); D = np.array([0, np.cos(TH), -np.sin(TH)]); U = np.array([0, np.sin(TH), np.cos(TH)])
def geo(G, f):
    p = OpenEXR.File(f'{G}/g{round(f*6):04d}.exr', separate_channels=True).parts
    c = {k: v.pixels for q in p for k, v in q.channels.items()}; g = lambda n: next(v for k, v in c.items() if k.endswith(n))
    P = np.stack([g('Position.X'), g('Position.Y'), g('Position.Z')], 2).astype(np.float64); miss = ~P.any(2)
    if miss.any():  # ღრიჭოში გარემო ჩანს: წერტილი არ აქვს, ამიტომ იმავე მიმართულებით ძალიან შორს ვსვამთ
        v, u = np.nonzero(miss); q = cam(f); P[miss] = [0, q['y'], 1.45]+1e4*(D+((u+.5-W/2)/q['F'])[:, None]*[1, 0, 0]-((v+.5-H/2)/q['F'])[:, None]*U)
    return P, g('Object Index.X').round().astype(np.int8)
def project(P, c):
    v = P-np.array([0, c['y'], 1.45]); z = np.maximum(v @ D, 1e-3)
    return (W/2+c['F']*v[..., 0]/z-.5).astype(np.float32), (H/2-c['F']*(v @ U)/z-.5).astype(np.float32), z
def pull(im, gs, cs, P, idx, ct):
    """im კადრიდან ამოიღებს იმას, რაც სამიზნე კადრში ჩანს. აბრუნებს ფერს და სად იყო ხილული"""
    Q = P.copy(); d = cs['k']-ct['k']; Q[..., 0] += np.where(idx == 1, -d, np.where(idx == 2, d, 0))  # კარის ფრთები თავად მოძრაობს
    x, y, z = project(Q, cs); col = cv2.remap(im, x, y, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    PS, IS = gs; xi, yi = np.rint(x).astype(int), np.rint(y).astype(int); ok = (xi >= 0) & (xi < W) & (yi >= 0) & (yi < H)
    best = np.full((H, W), 9., np.float32)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            u, v = np.clip(xi+a, 0, W-1), np.clip(yi+b, 0, H-1); r = np.linalg.norm(PS[v, u]-Q, axis=2)+9*(IS[v, u] != idx); best = np.minimum(best, r)
    return col, ok & (best < .008+.004*z)
dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
gx, gy = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
shift = lambda a, f: cv2.remap(a, gx+f[..., 0], gy+f[..., 1], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
def tween(A, B, ga, gb, gt, fa, fb, f):
    u = (f-fa)/(fb-fa); ct = cam(f); P, idx = gt
    a, va = pull(A.astype(np.float32), ga, cam(fa), P, idx, ct); b, vb = pull(B.astype(np.float32), gb, cam(fb), P, idx, ct)
    k = np.ones((3, 3), np.uint8); ia, ib = (cv2.erode(v.astype(np.uint8), k, iterations=2) for v in (va, vb))  # კიდეზე ფერი უკვე შერეულია
    wa = np.where(ia, 1, np.where(va, .05, 1e-4)); wb = np.where(ib, 1, np.where(vb, .05, 1e-4))
    fill = lambda x, y, m, n: (lambda k: x*(1-k)+y*k)(cv2.GaussianBlur(((m < .5) & (n > m)).astype(np.float32), (0, 0), .8)[..., None])
    a, b = fill(a, b, wa, wb), fill(b, a, wb, wa)
    # რაც დარჩა (ანარეკლი, ბზინვა), რამდენიმე პიქსელია: ოპტიკური ნაკადი შუაში ახვედრებს
    q = [cv2.cvtColor(np.clip(x, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY) for x in (a, b)]; F, G = dis.calc(q[0], q[1], None), dis.calc(q[1], q[0], None)
    lim = lambda x: cv2.GaussianBlur(x, (0, 0), 2)*(np.minimum(1, 14/np.maximum(np.linalg.norm(x, axis=2), 1e-3))[..., None])
    F, G = lim(F), lim(G); m = shift(a, -(1-u)*u*F+u*u*G)*(1-u)+shift(b, (1-u)**2*F-u*(1-u)*G)*u
    return np.clip(m, 0, 255).astype(np.uint8), 1-(va | vb).mean()
def finish(a):
    a = cv2.resize(a, (1080, 1920), interpolation=cv2.INTER_LANCZOS4).astype(np.float32)
    return np.clip(a+.4*(a-cv2.GaussianBlur(a, (0, 0), 1.6)), 0, 255).astype(np.uint8)
if __name__ == '__main__':
    T, G, O = sys.argv[1:4]; w, n = map(int, (sys.argv[4] if len(sys.argv) > 4 else '0/1').split('/'))
    os.makedirs(O, exist_ok=True); im = lambda i: cv2.imread(f'{T}/t{i:03d}.png'); have = [i for i in range(41) if os.path.exists(f'{T}/t{i:03d}.png')]
    for j in range(w, 121, n):
        f = j/3; a = max(i for i in have if i <= f+1e-6); b = min(i for i in have if i >= f-1e-6)
        r = im(a) if a == b else tween(im(a), im(b), geo(G, a), geo(G, b), geo(G, f), a, b, f)[0]
        cv2.imwrite(f'{O}/{j+1:03d}.jpg', finish(r), [cv2.IMWRITE_JPEG_QUALITY, 96])
