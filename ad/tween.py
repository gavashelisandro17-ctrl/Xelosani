"""შუალედური კადრები სცენის ზუსტი გეომეტრიით.
რენდერი:    hero.py 720 1280 20 T 0,1,…,40          (ფერი, t000.png…)
გეომეტრია:  hero.py 720 1280 1 G 0,0.333,…,40 geo    (თითო პიქსელის წერტილი, gNNNN.exr, ნომერი = კადრი × 6)
ანარეკლი:   იგივე + mirror ბოლოში                    (რა ჩანს სარკეში, mNNNN.exr)
აწყობა:     tween.py T G F [ნაწილი/სულ]   (121 კადრი 1080×1920, 001.jpg…)
ფერის ზოგი კადრი შეიძლება აკლდეს: შუალედი უახლოესი ორიდან აიწყობა. 0–18 ყველა სჯობს, მერე ყოველი მეორე კმარა."""
import cv2, numpy as np, OpenEXR, sys, os
W, H, DW, YM = 720, 1280, 1.1, 1.76
cv2.setNumThreads(1)
e = lambda t: t*t*(3-2*t); cl = lambda t: max(0., min(1., t))
def cam(f):  # იგივე მოძრაობა, რაც render/hero.py-ში
    t = f/40; return dict(y=-4.6+4.75*e(cl(t/.97)), F=(32-9*e(cl((t-.35)/.6)))/36*H, k=e(cl((t-.04)/.42))*DW/2)
TH = np.arctan(.03); D = np.array([0, np.cos(TH), -np.sin(TH)]); U = np.array([0, np.sin(TH), np.cos(TH)])
def load(G, f, k):
    p = OpenEXR.File(f'{G}/{k}{round(f*6):04d}.exr', separate_channels=True).parts
    c = {k: v.pixels for q in p for k, v in q.channels.items()}; g = lambda n: next(v for k, v in c.items() if k.endswith(n))
    return np.stack([g('Position.X'), g('Position.Y'), g('Position.Z')], 2).astype(np.float64), g('Object Index.X').round().astype(np.int8)
def geo(G, f):
    P, idx = load(G, f, 'g')
    if os.path.exists(f'{G}/m{round(f*6):04d}.exr'):  # სარკე: წერტილად ანარეკლის მოჩვენებითი ადგილი ითვლება, სარკის მიღმა
        R, j = (x[:, ::-1] for x in load(G, f, 'm')); m = (abs(P[..., 1]-YM) < .002) & (P[..., 2] > .985) & R.any(2)
        P[m] = R[m]*[1, -1, 1]+[0, 2*YM, 0]; idx[m] = j[m]+3
    miss = ~P.any(2)
    if miss.any():  # ღრიჭოში გარემო ჩანს: წერტილი არ აქვს, ამიტომ იმავე მიმართულებით ძალიან შორს ვსვამთ
        v, u = np.nonzero(miss); q = cam(f); P[miss] = [0, q['y'], 1.45]+1e4*(D+((u+.5-W/2)/q['F'])[:, None]*[1, 0, 0]-((v+.5-H/2)/q['F'])[:, None]*U)
    return P, idx
def project(P, c):
    v = P-np.array([0, c['y'], 1.45]); z = np.maximum(v @ D, 1e-3)
    return (W/2+c['F']*v[..., 0]/z-.5).astype(np.float32), (H/2-c['F']*(v @ U)/z-.5).astype(np.float32), z
def pull(im, gs, cs, P, idx, ct):
    """im კადრიდან ამოიღებს იმას, რაც სამიზნე კადრში ჩანს. აბრუნებს ფერს და სად იყო ხილული"""
    Q = P.copy(); d = cs['k']-ct['k']; Q[..., 0] += np.where(idx % 3 == 1, -d, np.where(idx % 3 == 2, d, 0))  # კარის ფრთები თავად მოძრაობს
    x, y, z = project(Q, cs); col = cv2.remap(im, x, y, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    PS, IS = gs; xi, yi = np.rint(x).astype(int), np.rint(y).astype(int); ok = (xi >= 0) & (xi < W) & (yi >= 0) & (yi < H)
    best = np.full((H, W), 9., np.float32)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            u, v = np.clip(xi+a, 0, W-1), np.clip(yi+b, 0, H-1); r = np.linalg.norm(PS[v, u]-Q, axis=2)+9*(IS[v, u] != idx); best = np.minimum(best, r)
    ok &= best < .008+.004*z
    if (idx > 2).any():  # სარკის პანელებს შორის ნაკერია: ანარეკლს ფერი ნაკერიდან არ უნდა აჰყვეს
        cm = cv2.erode((IS > 2).astype(np.uint8), np.ones((3, 3), np.uint8)); ok &= (idx < 3) | (cm[np.clip(yi, 0, H-1), np.clip(xi, 0, W-1)] > 0)
    return col, ok
dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
gx, gy = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
shift = lambda a, f: cv2.remap(a, gx+f[..., 0], gy+f[..., 1], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
def tween(A, B, ga, gb, gt, fa, fb, f):
    u = (f-fa)/(fb-fa); ct = cam(f); P, idx = gt
    a, va = pull(A.astype(np.float32), ga, cam(fa), P, idx, ct); b, vb = pull(B.astype(np.float32), gb, cam(fb), P, idx, ct)
    k = np.ones((3, 3), np.uint8); ia, ib = (cv2.erode(v.astype(np.uint8), k, iterations=2) for v in (va, vb))  # კიდეზე ფერი უკვე შერეულია
    wa = np.where(ia, 1, np.where(va, .05, 1e-4)); wb = np.where(ib, 1, np.where(vb, .05, 1e-4))
    fill = lambda x, y, m, n: (lambda k: x*(1-k)+y*k)(cv2.GaussianBlur(((m < .5) & (n > m)).astype(np.float32), (0, 0), .8)[..., None])
    a, b = fill(a, b, wa, wb), fill(b, a, wb, wa); h = ~(va | vb) & (idx > 2)
    if h.any(): a, b = (np.where(h[..., None], cv2.inpaint(np.clip(x, 0, 255).astype(np.uint8), h.astype(np.uint8), 3, cv2.INPAINT_TELEA), x).astype(np.float32) for x in (a, b))
    # რაც დარჩა (ანარეკლი, ბზინვა), რამდენიმე პიქსელია: ოპტიკური ნაკადი შუაში ახვედრებს
    q = [cv2.cvtColor(np.clip(x, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY) for x in (a, b)]; F, G = dis.calc(q[0], q[1], None), dis.calc(q[1], q[0], None)
    lim = lambda x: cv2.GaussianBlur(x, (0, 0), 2)*(np.minimum(1, 14/np.maximum(np.linalg.norm(x, axis=2), 1e-3))[..., None])
    F, G = lim(F), lim(G); m = shift(a, -(1-u)*u*F+u*u*G)*(1-u)+shift(b, (1-u)**2*F-u*(1-u)*G)*u
    return np.clip(m, 0, 255).astype(np.uint8), 1-(va | vb).mean()
def finish(a, want=None):
    """ზრდის 1080×1920-მდე და ამკვეთრებს. want: სასურველი სიმკვეთრე, რომ აწყობილი კადრები ნამდვილებს შორის არ ციმციმებდეს"""
    a = cv2.resize(a, (1080, 1920), interpolation=cv2.INTER_LANCZOS4).astype(np.float32); d = a-cv2.GaussianBlur(a, (0, 0), 1.6)
    p, q = (cv2.Laplacian(cv2.cvtColor(x, cv2.COLOR_BGR2GRAY)[200:1500], cv2.CV_32F).ravel() for x in (a, d)); vp, vq, c = p.var(), q.var(), np.mean(p*q); k = .2
    if want: k = float(np.clip((-c+max(0, c*c-vq*(vp-want**2))**.5)/vq, 0, 1.5))
    return np.clip(a+k*d, 0, 255).astype(np.uint8), (vp+2*c*k+vq*k*k)**.5
def build(T, G, O, js):
    os.makedirs(O, exist_ok=True); im = lambda i: cv2.imread(f'{T}/t{i:03d}.png'); have = [i for i in range(41) if os.path.exists(f'{T}/t{i:03d}.png')]; memo = {}
    def real(i):
        if i not in memo: memo[i] = finish(im(i))
        return memo[i]
    for j in js:
        f = j/3; a = max(i for i in have if i <= f+1e-6); b = min(i for i in have if i >= f-1e-6)
        r = real(a)[0] if a == b else finish(tween(im(a), im(b), geo(G, a), geo(G, b), geo(G, f), a, b, f)[0], real(a)[1]+(real(b)[1]-real(a)[1])*(f-a)/(b-a))[0]
        cv2.imwrite(f'{O}/{j+1:03d}.jpg', r, [cv2.IMWRITE_JPEG_QUALITY, 96])
if __name__ == '__main__':
    w, n = map(int, (sys.argv[4] if len(sys.argv) > 4 else '0/1').split('/')); build(*sys.argv[1:4], range(w, 121, n))
