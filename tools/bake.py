"""Vypočítá PBR textury hry (barva + normála/drsnost) a atlas vegetace.

Každá vrstva vznikne jako dvojice souborů v ../textures:
  <jmeno>_c.jpg  barva (sRGB)
  <jmeno>_n.jpg  R,G = normála X,Y (OpenGL), B = drsnost
Fototexturu lze nasadit tak, že se tyto dva soubory přepíšou (viz pack_photo.py).

Použití: python3 bake.py [jmeno ...]
"""
import sys, os, numpy as np, cv2
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, map_coordinates

S = 1024
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'textures')
yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)


def fbm(seed, beta=2.0, lo=1, hi=512, ax=1.0, ay=1.0):
    """Bezešvý šum ve frekvenční oblasti. ax/ay > 1 šum v dané ose protáhne."""
    r = np.random.default_rng(seed)
    f = np.fft.fft2(r.standard_normal((S, S)))
    fx = np.fft.fftfreq(S) * S
    k = np.sqrt((fx[None, :] * ax) ** 2 + (fx[:, None] * ay) ** 2)
    k[0, 0] = 1
    a = k ** (-beta / 2) * (k >= lo) * (k <= hi)
    a[0, 0] = 0
    n = np.real(np.fft.ifft2(f * a))
    return (n / n.std()).astype(np.float32)


def blur(a, s): return gaussian_filter(a, s, mode='wrap')
def warp(a, dx, dy): return map_coordinates(a, [(yy + dy) % S, (xx + dx) % S], order=1, mode='grid-wrap')
def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
def mix(a, b, t):
    if np.ndim(t) == 2: t = t[..., None]
    return np.asarray(a) * (1 - t) + np.asarray(b) * t
def rgb(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)
def solid(h): return np.ones((S, S, 3), np.float32) * rgb(h)
def norm01(a): return (a - a.min()) / (a.max() - a.min())


def worley(n, seed, ax=1.0, relax=2):
    """Bezešvé buňky. Vrací vzdálenost k hraně, id buňky a střed. ax zplošťuje kameny do šířky."""
    r = np.random.default_rng(seed)
    W, H = S, S * ax
    p = r.random((n, 2)) * [W, H]
    q = np.stack([xx.ravel(), yy.ravel() * ax], 1)
    sub = q.reshape(S, S, 2)[::8, ::8].reshape(-1, 2)
    for _ in range(relax):
        _, i = cKDTree(p, boxsize=[W, H]).query(sub)
        for k in range(n):
            m = i == k
            if m.any():
                d = (sub[m] - p[k] + [W / 2, H / 2]) % [W, H] - [W / 2, H / 2]
                p[k] = (p[k] + d.mean(0) * .8) % [W, H]
    wx, wy = fbm(seed + 1, 2.4, 3, 60) * 5, fbm(seed + 2, 2.4, 3, 60) * 5
    q2 = np.stack([(q[:, 0] + wx.ravel()) % W, (q[:, 1] + wy.ravel()) % H], 1)
    d, i = cKDTree(p, boxsize=[W, H]).query(q2, k=3)
    def delta(j):
        return (p[i[:, j]] - q2 + [W / 2, H / 2]) % [W, H] - [W / 2, H / 2]
    a = delta(0)
    e = np.full(len(q), 1e9)
    for j in (1, 2):
        b = delta(j)
        ab = b - a
        l = np.linalg.norm(ab, axis=1) + 1e-6
        e = np.minimum(e, ((a + b) / 2 * ab).sum(1) / l)
    return e.reshape(S, S).astype(np.float32), i[:, 0].reshape(S, S), a.reshape(S, S, 2)


def save(name, col, h, rough, strength, ao=1.0):
    """h je výška v pixelech reliéfu, strength škáluje sklon."""
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5 * strength
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5 * strength
    l = np.sqrt(gx * gx + gy * gy + 1)
    cav = np.clip((h - blur(h, 9)) / (h.std() + 1e-5), -2, 2)
    cav2 = np.clip((h - blur(h, 30)) / (h.std() + 1e-5), -2, 2)
    col = col * (1 + ao * .13 * cav + ao * .09 * cav2)[..., None]
    nrm = np.stack([-gx / l * .5 + .5, gy / l * .5 + .5, np.broadcast_to(rough, (S, S))], 2)
    for suf, im in (('c', col), ('n', nrm)):
        im = (np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)
        cv2.imwrite(f'{OUT}/{name}_{suf}.jpg', im[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 84])


def strokes(n, seed, length, width, angle, spread, val, bend=0.0, field=None):
    """Tisíce stébel: vrací jasovou mapu, výšku a náhodné id stébla."""
    r = np.random.default_rng(seed)
    v = np.zeros((S, S), np.float32); hh = np.zeros((S, S), np.float32); idm = np.zeros((S, S), np.float32)
    for k in range(n):
        x, y = r.random(2) * S
        L = length * r.uniform(.5, 1.3)
        a = angle + r.normal() * spread
        b = r.normal() * bend
        t = np.linspace(0, 1, 5)
        px = x + np.cos(a + b * t) * L * t
        py = y + np.sin(a + b * t) * L * t
        w = max(1, int(round(width * r.uniform(.6, 1.4))))
        c = r.uniform(*val); idv = r.random(); z = k / n
        for ox in (-S, 0, S):
            if px.max() + ox < 0 or px.min() + ox > S: continue
            for oy in (-S, 0, S):
                if py.max() + oy < 0 or py.min() + oy > S: continue
                pts = np.stack([px + ox, py + oy], 1)
                p = np.int32(pts * 8)
                for im, vv in ((v, c), (hh, z), (idm, idv)):
                    cv2.polylines(im, [p], False, float(vv), w, cv2.LINE_AA if im is v else cv2.LINE_8, 3)
    return v, hh, idm


# ---------------------------------------------------------------- materiály

def plaster():
    big, mid, fine = fbm(1, 2.6, 1, 20), fbm(2, 1.8, 6, 120), fbm(3, .6, 60, 512)
    trowel = fbm(4, 2.0, 5, 90, 1, 3.5)
    ridge = np.abs(warp(fbm(5, 2.4, 3, 40), big * 12, mid * 8))
    crack = 1 - sstep(.0, .028, ridge + .05 * sstep(-.2, .9, fbm(6, 2.6, 1, 6)))
    chip = sstep(1.75, 1.95, fbm(7, 2.2, 3, 90))
    c = mix(rgb('d8ccb2'), rgb('c4b391'), sstep(-1.4, 1.6, big))
    c = mix(c, rgb('e6dec9'), sstep(.2, 2, mid) * .5) * (1 + .025 * fine + .03 * trowel)[..., None]
    c = mix(c, rgb('9a8160'), chip * .8)
    c = c * (1 - .35 * crack)[..., None]
    h = mid * 1.0 + trowel * 1.3 + fine * .28 - crack * 2.5 - chip * 5
    save('plaster', c, h, .92 - .04 * chip, .34, .5)


def timber():
    g1 = warp(fbm(10, 1.9, 2, 400, 1, 26), fbm(11, 3, 1, 5) * 14, 0)
    g2 = fbm(12, .9, 30, 512, 1, 50)
    crack = sstep(1.35, 2.0, warp(fbm(13, 1.6, 8, 220, 1, 34), fbm(14, 3, 1, 5) * 14, 0))
    adze = fbm(15, 2.2, 3, 26, 1.4, 1)
    c = mix(rgb('4a3524'), rgb('7d6248'), sstep(-1.6, 1.7, g1))
    c = mix(c, rgb('8d8072'), sstep(-.2, 2.2, fbm(16, 2.6, 1, 14, 1, 4)) * .45)
    c = c * (1 + .05 * g2 - .5 * crack)[..., None]
    save('timber', c, g1 * .9 + g2 * .5 - crack * 5 + adze * 1.6, .84 + .1 * crack, .42, .7)


def planks():
    n = 7; w = S / n
    r = np.random.default_rng(20)
    edge = np.abs(((xx + fbm(21, 2.6, 1, 14, 1, 5) * 1.3) % w) - w / 2)
    i = ((xx + fbm(21, 2.6, 1, 14, 1, 5) * 1.3) // w).astype(int) % n
    off = r.integers(0, S, n)[i]
    base = fbm(22, 1.9, 2, 400, 1, 22); fine = fbm(23, .9, 30, 512, 1, 44)
    kn = fbm(24, 2.8, 2, 9, 1, 2.4) * 16
    g = base[(yy.astype(int) + off) % S, (xx + kn).astype(int) % S]
    f = fine[(yy.astype(int) + off) % S, xx.astype(int)]
    gap = sstep(w / 2 - 5, w / 2 - 1.5, edge)
    tone = r.uniform(-.13, .13, n)[i]
    c = mix(rgb('5e4630'), rgb('94795a'), sstep(-1.7, 1.7, g))
    c = mix(c, rgb('9b9184'), sstep(-.3, 2, fbm(25, 2.6, 1, 10, 1, 3)) * .5)
    c = c * (1 + tone + .05 * f)[..., None] * (1 - .82 * gap)[..., None]
    for k in range(n):
        for yk in (S * .12, S * .62):
            m = np.hypot(xx - (k + .5) * w, yy - yk)
            c = c * (1 - .7 * (1 - sstep(3, 5, m)))[..., None]
    cup = -((edge / (w / 2)) ** 2) * 3
    save('planks', c, g * .9 + f * .45 - gap * 12 + cup, .86, .4, .6)


def rubble():
    e, i, a = worley(105, 30, 1.45, 3)
    r = np.random.default_rng(31); m = i.max() + 1
    joint = 1 - sstep(4, 13, e + fbm(32, 1.9, 8, 120) * 1.8)
    pal = np.array([rgb(k) for k in ('8f897d', '7c776d', 'a39a88', '6f6b66', '988b74', '85807a', 'a89f92')])
    c = pal[r.integers(0, len(pal), m)[i]] * (1 + r.uniform(-.12, .12, m)[i])[..., None]
    mid, fine = fbm(33, 1.8, 6, 200), fbm(34, .7, 50, 512)
    c = c * (1 + .1 * mid + .05 * fine)[..., None]
    c = mix(c, rgb('6b7050'), sstep(.9, 2.2, fbm(35, 2.4, 2, 60)) * .45)
    mort = mix(rgb('a59a83'), rgb('8b806b'), norm01(fbm(36, 1.4, 8, 300)))
    c = mix(c, mort, joint)
    tx, ty = r.normal(0, .07, m)[i], r.normal(0, .07, m)[i]
    dome = 1 - np.exp(-np.maximum(e, 0) / 17)
    h = dome * 24 + a[..., 0] * tx + a[..., 1] * ty + mid * 2.3 + fine * .5
    h = h * (1 - joint) + joint * (3 + fine * .8 + mid)
    save('rubble', c, h, .9, .22, 1)


def blocks(rows, seed, wmin, wmax):
    r = np.random.default_rng(seed)
    ys = np.cumsum(r.uniform(.82, 1.18, rows)); ys = np.concatenate([[0], ys / ys[-1] * S])
    e = np.zeros((S, S), np.float32); ids = np.zeros((S, S), int); k = 0
    wy = yy + fbm(seed + 1, 2.6, 2, 40) * 1.6; wx = xx + fbm(seed + 2, 2.6, 2, 40) * 1.6
    wy, wx = wy % S, wx % S
    for a, b in zip(ys[:-1], ys[1:]):
        n = r.integers(wmin, wmax + 1)
        xs = np.cumsum(r.uniform(.7, 1.3, n)); xs = np.concatenate([[0], xs / xs[-1] * S]); o = r.uniform(0, S)
        for p, q in zip(xs[:-1], xs[1:]):
            lx = (wx - o - p) % S
            m = (wy >= a) & (wy < b) & (lx < q - p)
            e[m] = np.minimum(np.minimum(lx, q - p - lx), np.minimum(wy - a, b - wy))[m]
            ids[m] = k; k += 1
    return e, ids, k


def ashlar():
    e, i, m = blocks(8, 40, 4, 6)
    r = np.random.default_rng(41)
    mid, fine, pit = fbm(42, 1.9, 4, 200), fbm(43, .7, 50, 512), fbm(44, 1.5, 20, 200)
    chip = fbm(45, 2, 6, 90) * 2.2
    joint = 1 - sstep(3, 7.5, e + chip)
    pal = np.array([rgb(k) for k in ('a89f8c', '9b927f', 'b3a994', '928b7d', 'a3957b')])
    c = pal[r.integers(0, len(pal), m)[i]] * (1 + r.uniform(-.1, .1, m)[i])[..., None]
    c = c * (1 + .08 * mid + .045 * fine)[..., None]
    c = mix(c, rgb('6e675b'), sstep(.3, 2.2, fbm(46, 2.5, 1, 40, 1.6, 1)) * .5)
    c = mix(c, rgb('777a55'), sstep(1.3, 2.4, fbm(47, 2.3, 2, 80)) * .5)
    c = mix(c, rgb('83796a'), joint * .85)
    h = (1 - np.exp(-np.maximum(e, 0) / 6)) * 9 + mid * 1.6 + fine * .6 - sstep(1.2, 2, pit) * 3 + r.uniform(-2, 2, m)[i]
    save('ashlar', c, h * (1 - joint), .88, .3, .9)


def brick():
    e, i, m = blocks(12, 50, 5, 5)
    r = np.random.default_rng(51)
    mid, fine = fbm(52, 1.8, 5, 200), fbm(53, .7, 60, 512)
    joint = 1 - sstep(4, 8, e + fbm(54, 2, 8, 90) * 1.6)
    pal = np.array([rgb(k) for k in ('8d4f3a', '7d4534', '9c6047', '6f4034', 'a46b4e')])
    c = pal[r.integers(0, len(pal), m)[i]] * (1 + .12 * mid + .05 * fine)[..., None]
    c = mix(c, rgb('3a302a'), sstep(.4, 2.2, fbm(55, 2.5, 1, 30)) * .5)
    c = mix(c, rgb('a2957f'), joint * .9)
    save('brick', c, (1 - joint) * (8 + mid * 1.4 + r.uniform(-2, 2, m)[i]) + fine * .6, .9, .28, .9)


def thatch():
    v, z, idm = strokes(26000, 60, 120, 2.2, np.pi / 2, .075, (.35, 1), .1)
    rows = 5
    ph = ((yy + fbm(61, 2.2, 3, 60) * 9 + fbm(62, 1.2, 40, 400, 3, 1) * 5) / S * rows) % 1
    lay = ph ** 1.6
    tone = fbm(63, 2.5, 1, 14)
    c = mix(rgb('55452f'), rgb('b59a69'), np.clip(v, 0, 1))
    c = mix(c, rgb('8e8876'), sstep(-1, 1.6, tone) * .55)
    c = c * (.72 + .36 * lay)[..., None]
    c = mix(c, rgb('5d6239'), sstep(1.1, 2.3, fbm(64, 2.3, 2, 60)) * .5)
    save('thatch', c, v * 6 + z * 5 + lay * 16, .96, .17, .8)


def roof(name, rows, cols, seed, pal, rnd, th, moss, woody):
    r = np.random.default_rng(seed)
    H, W = S / rows, S / cols
    row = (yy // H).astype(int)
    fy = (yy % H) / H
    x = xx + (row % 2) * W / 2 + (0 if not woody else r.uniform(-W * .2, W * .2, rows)[row])
    col = (x // W).astype(int) % cols; fx = (x % W) / W
    k = row * cols + col; m = rows * cols
    low = 1 - r.uniform(0, .10 if woody else .05, m)[k]
    edge = np.minimum(fx, 1 - fx) * W
    if rnd:  # bobrovka: zaoblený spodek
        lowc = low - .30 * (np.abs(fx - .5) * 2) ** 2.6
    else:
        lowc = low
    under = sstep(-.012, .012, fy - lowc)
    gap = (1 - sstep(1.2, 3.4, edge)) * (1 - under)
    mid, fine = fbm(seed + 1, 1.8, 5, 200), fbm(seed + 2, .8, 50, 512, 1, 14 if woody else 1)
    P = np.array([rgb(q) for q in pal])
    c = P[r.integers(0, len(P), m)[k]] * (1 + r.uniform(-.14, .14, m)[k] + .08 * mid + .07 * fine)[..., None]
    c = mix(c, rgb('77784f'), sstep(moss, moss + 1.3, fbm(seed + 3, 2.4, 2, 80)) * .6)
    c = mix(c, rgb('4a443c'), sstep(.4, 2.4, fbm(seed + 4, 2.5, 1, 30)) * .4)
    c = c * (1 - .62 * under - .6 * gap)[..., None] * (.86 + .2 * fy)[..., None]
    h = fy * th + r.uniform(-2, 2, m)[k] + (fx - .5) * r.normal(0, 4, m)[k] + mid * .9 + fine * .8 - under * th * .9 - gap * th * .7
    save(name, c, h, .85 if not woody else .92, .3, .7)


def tiles(): roof('tiles', 8, 9, 70, ('8a5340', '96604a', '7a4a3b', '9c6c52', '6d463a', '8f5a45'), True, 14, .9, False)
def shingles(): roof('shingles', 6, 9, 80, ('6e6255', '7f7466', '5f5347', '8b8172', '74634f'), False, 13, .8, True)


def cobble():
    e, i, a = worley(150, 90, 1.0, 4)
    r = np.random.default_rng(91); m = i.max() + 1
    mid, fine = fbm(92, 1.8, 6, 200), fbm(93, .7, 50, 512)
    joint = 1 - sstep(3, 12, e + mid * 1.4)
    pal = np.array([rgb(k) for k in ('827c72', '706b64', '958c7d', '6a6865', '8a7f6c')])
    c = pal[r.integers(0, len(pal), m)[i]] * (1 + r.uniform(-.1, .1, m)[i] + .08 * mid + .04 * fine)[..., None]
    c = mix(c, mix(rgb('5d4e3b'), rgb('6d6040'), norm01(fbm(94, 2, 2, 90))), joint)
    h = (1 - np.exp(-np.maximum(e, 0) / 15)) * 24 * (1 - joint) + mid * 1.4 + fine * .6
    save('cobble', c, h, .82 + .12 * joint, .22, 1)


def dirt():
    big, mid, fine = fbm(100, 2.4, 1, 24), fbm(101, 1.7, 6, 200), fbm(102, .5, 60, 512)
    e, i, _ = worley(900, 103, 1, 0)
    r = np.random.default_rng(104); m = i.max() + 1
    keep = r.random(m)[i] < .3
    st = sstep(4, 7, e) * keep
    c = mix(rgb('6f583d'), rgb('8f7656'), sstep(-1.6, 1.6, big * .7 + mid * .5)) * (1 + .06 * fine)[..., None]
    c = mix(c, np.array([rgb(k) for k in ('8d8577', '776f63', '9d9280')])[r.integers(0, 3, m)[i]], st * .85)
    save('dirt', c, mid * 2.6 + big * 3 + fine * .8 + st * np.minimum(e, 12) * .7, .95, .3, .7)


def grass():
    v, z, idm = strokes(42000, 110, 46, 2.4, 0, 9, (.25, 1), .9)
    tone = fbm(111, 2.3, 1, 20)
    c = mix(rgb('2f3a18'), rgb('75843c'), np.clip(v, 0, 1))
    c = mix(c, rgb('96914f'), (idm > .84) * .55 * np.clip(v, 0, 1))
    c = mix(c, rgb('4f6b2a'), sstep(-1, 1.5, tone) * .35)
    c = mix(c, rgb('5f5136'), sstep(1.6, 2.4, fbm(112, 2, 4, 90)) * .6)
    save('grass', c, v * 5 + z * 9, .95, .2, .9)


def litter():
    r = np.random.default_rng(120)
    base = mix(rgb('4a3b27'), rgb('5f5032'), norm01(fbm(121, 2, 2, 200)))
    v = np.zeros((S, S), np.float32); idm = np.zeros((S, S), np.float32)
    for k in range(5200):
        x, y = r.random(2) * S; L = r.uniform(8, 20); w = L * r.uniform(.3, .55); an = r.random() * 360; b = r.uniform(.4, 1)
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                if -30 < x + ox < S + 30 and -30 < y + oy < S + 30:
                    for im, vv in ((v, b), (idm, r.random())):
                        cv2.ellipse(im, (int(x + ox), int(y + oy)), (int(L), int(w)), an, 0, 360, float(vv), -1)
    pal = np.array([rgb(q) for q in ('7a5c33', '8b6a3b', '5f4a2c', '6d6a35', '93723f', '56502b')])
    c = mix(base, pal[(idm * 5.99).astype(int)] * (.45 + .6 * v)[..., None], (v > 0) * .9)
    save('litter', c, v * 7 + fbm(122, 1.2, 20, 300), .96, .25, .9)


def rock():
    a, b = fbm(130, 2.3, 2, 300, 2.4, 1), fbm(131, 1.9, 4, 300)
    w = warp(fbm(132, 2.2, 2, 60, 2, 1), a * 10, b * 14)
    ridg = 1 - np.abs(w); fine = fbm(133, .8, 50, 512)
    crack = 1 - sstep(0, .06, np.abs(warp(fbm(134, 2.3, 3, 60), b * 16, a * 16)))
    c = mix(rgb('5e5a54'), rgb('938c80'), sstep(-1.6, 1.6, a * .6 + ridg * .7)) * (1 + .06 * fine + .05 * b)[..., None]
    c = mix(c, rgb('6d6f4d'), sstep(1, 2.3, fbm(135, 2.4, 2, 60)) * .5) * (1 - .45 * crack)[..., None]
    save('rock', c, a * 6 + ridg * 7 + b * 2.5 + fine * .7 - crack * 8, .9, .24, 1)


def gravel():
    e, i, _ = worley(1700, 140, 1, 1)
    r = np.random.default_rng(141); m = i.max() + 1
    pal = np.array([rgb(k) for k in ('8c8475', '77716a', 'a0957f', '696560', '938468')])
    c = pal[r.integers(0, 5, m)[i]] * (1 + r.uniform(-.16, .16, m)[i] + .04 * fbm(142, .7, 50, 512))[..., None]
    j = 1 - sstep(1, 4, e); c = mix(c, rgb('63573f'), j * .8)
    save('gravel', c, np.minimum(e, 10) * (1.0 + r.uniform(-.4, .4, m)[i]), .85, .34, .9)


def soil():
    fur = np.cos(yy / S * 2 * np.pi * 5 + fbm(150, 2.4, 1, 20) * .25)
    mid, clod, fine = fbm(151, 1.6, 8, 200), fbm(152, 1.9, 16, 120), fbm(153, .5, 60, 512)
    c = mix(rgb('3f2f1f'), rgb('70573b'), norm01(fur * .8 + mid * .3 + clod * .25)) * (1 + .06 * fine)[..., None]
    save('soil', c, fur * 14 + clod * 4 + mid * 2 + fine, .96, .22, .9)


def straw():
    v, z, idm = strokes(16000, 160, 95, 3, 0, 9, (.35, 1), .35)
    c = mix(rgb('6a5228'), rgb('d2b16a'), np.clip(v, 0, 1)); c = mix(c, rgb('9c8a4a'), (idm > .7) * .45)
    save('straw', c, v * 5 + z * 10, .93, .22, .9)


def cloth():
    n = 128
    u, w = np.sin(xx / S * np.pi * 2 * n / 2), np.sin(yy / S * np.pi * 2 * n / 2)
    wv = np.where(((xx // 8).astype(int) + (yy // 8).astype(int)) % 2 == 0, np.abs(u), np.abs(w))
    sl, fold = fbm(170, 1.2, 10, 300, 1, 6) + fbm(171, 1.2, 10, 300, 6, 1), fbm(172, 2.8, 1, 8)
    c = solid('d9d3c6') * (.80 + .2 * wv + .035 * sl + .03 * fold)[..., None]
    save('cloth', c, wv * 2.6 + fold * 5 + sl * .5, .95, .3, .3)


def iron():
    ham, fine = fbm(180, 2.2, 6, 40), fbm(181, .8, 40, 512)
    c = mix(rgb('3b3b3d'), rgb('57565a'), sstep(-1.5, 1.5, ham)) * (1 + .05 * fine)[..., None]
    c = mix(c, rgb('6b4a33'), sstep(.8, 2.2, fbm(182, 2, 3, 200)) * .55)
    save('iron', c, ham * 3.4 + fine * .3, .55 + .25 * sstep(.8, 2.2, fbm(182, 2, 3, 200)), .3, .4)


def plain():
    a, b = fbm(190, 2, 3, 200), fbm(191, .7, 40, 512)
    save('plain', solid('dcdcdc') * (1 + .035 * a + .02 * b)[..., None], a * 1.2 + b * .25, .78, .3, .4)


def bark():
    a = warp(fbm(200, 1.9, 5, 260, 1, 4.5), fbm(201, 2.6, 2, 14) * 10, 0)
    r = 1 - np.abs(a); fine = fbm(202, .8, 50, 512)
    c = mix(rgb('3a2e23'), rgb('7d6a54'), sstep(-1, .95, r)) * (1 + .07 * fine)[..., None]
    c = mix(c, rgb('6f7650'), sstep(.9, 2.2, fbm(203, 2.4, 1, 40)) * .4)
    save('bark', c, r * 13 + fine, .96, .25, .9)


def rings():
    cx = np.hypot(xx - S / 2, yy - S / 2) + fbm(210, 2.8, 1, 8) * 13
    g = np.sin(cx / S * np.pi * 2 * 24 + fbm(211, 2.4, 1, 10) * .6); fine = fbm(212, .8, 40, 512)
    th = np.arctan2(yy - S / 2, xx - S / 2)
    crack = (1 - sstep(.0, .035, np.abs(np.sin(th * 2.5 + .7)) * cx / S)) * sstep(40, 200, cx)
    c = mix(rgb('a88557'), rgb('cfae7b'), norm01(g)) * (1 + .05 * fine)[..., None] * (1 - .5 * crack)[..., None]
    c = mix(c, rgb('4a3a29'), sstep(S * .455, S * .475, cx))
    save('rings', c, g * 1.4 + fine * .6 - crack * 7, .88, .3, .4)


def wicker():
    rows, cols = 16, 4
    H, W = S / rows, S / cols
    row = (yy // H).astype(int); sgn = np.where(row % 2 == 0, 1, -1)
    fy = (yy % H) / H - .5
    wave = np.cos(xx / W * np.pi + (row % 2) * np.pi)
    body = np.sqrt(np.clip(1 - (fy * 2.15) ** 2, 0, 1))
    st = np.exp(-(((xx % W) - W / 2) / 16) ** 2)
    r = np.random.default_rng(221)
    grain = fbm(220, 1.2, 10, 400, 14, 1)
    c = mix(rgb('4c3a26'), rgb('86694a'), np.clip(body, 0, 1)) * (1 + r.uniform(-.16, .16, rows)[row] + .1 * grain)[..., None]
    c = c * (.62 + .38 * (wave * .5 + .5))[..., None]
    save('wicker', c, body * 13 + wave * 9 + st * 4 + grain, .9, .26, .8)


def glass():
    n = 6
    a, b = (xx + yy) / S * n, (xx - yy) / S * n
    d = np.minimum(np.abs(a - np.round(a)), np.abs(b - np.round(b))) * S / n
    lead = 1 - sstep(5, 9, d)
    i = (np.floor(a).astype(int) % n) * n + np.floor(b).astype(int) % n
    r = np.random.default_rng(230); t = r.random(n * n)[i]
    c = mix(rgb('27322f'), rgb('46534a'), t) * (1 + .1 * fbm(231, 2.5, 2, 30))[..., None]
    c = mix(c, rgb('2a2a2a'), lead)
    save('glass', c, lead * 9 + fbm(232, 2.8, 2, 12) * 3, .16 + .5 * lead, .3, .2)


# ---------------------------------------------------------------- atlas vegetace

def foliage():
    C, SS = 512, 2  # buňka, supersampling
    N = C * SS
    atlas = np.zeros((4 * C, 4 * C, 4), np.uint8)
    r = np.random.default_rng(300)

    def u8(c): return tuple(int(np.clip(q, 0, 1) * 255) for q in c) + (255,)

    def leaf(im, x, y, a, L, w, col, shape='oval'):
        """List: laločnatý nebo špičatý obrys, zaoblení (tmavší u žilky i u kraje), světlá žilka a špička."""
        ca, sa = np.cos(a), np.sin(a)
        def pt(u, v): return (x + ca * u - sa * v, y + sa * u + ca * v)
        if shape == 'needle':
            q = [pt(0, -w), pt(L * .8, -w * .8), pt(L, 0), pt(L * .8, w * .8), pt(0, w)]
            cv2.fillPoly(im, [np.int32(np.array(q) * 8)], u8(col), cv2.LINE_AA, 3); return
        t = np.linspace(0, 1, 25)
        if shape == 'oak':
            pr = np.interp(t, [0, .10, .22, .30, .42, .50, .63, .71, .84, .93, 1], [.06, .16, .52, .34, .80, .52, 1, .66, .78, .52, 0])
        else:
            pr = np.sin(np.pi * t ** .72) ** .9 * (1 + .05 * np.cos(t * 55))
        bend = r.normal() * .10 * L * (t - t * t); col = np.asarray(col)
        light = .5 + .5 * np.cos(a + np.pi / 2)            # která půlka se odvrací od světla
        for sgn in (1, -1):
            for f, k in ((1, .86), (.80, 1.0), (.52, 1.08), (.24, .94)):
                k = k * (1.10 if (sgn > 0) == (light > .5) else .86)
                q = [pt(tt * L, z + sgn * v * w * f) for tt, v, z in zip(t, pr, bend)] + [pt(tt * L, z) for tt, z in zip(t[::-1], bend[::-1])]
                cv2.fillPoly(im, [np.int32(np.array(q) * 8)], u8(col * k), cv2.LINE_AA, 3)
        cv2.polylines(im, [np.int32(np.array([pt(tt * L, z) for tt, z in zip(t, bend)]) * 8)], False, u8(col * 1.32 + .02), 1, cv2.LINE_AA, 3)

    def twig(im, x0, y0, x1, y1, w, col):
        cv2.line(im, (int(x0 * 8), int(y0 * 8)), (int(x1 * 8), int(y1 * 8)), u8(col), max(1, int(w)), cv2.LINE_AA, 3)

    def put(cell, im):
        a = im[..., 3:4] / 255.
        rgbp = im[..., :3] * 1.0
        # rozšíření barvy pod průhledné okraje, aby mipmapy netmavly
        m = a[..., 0]; acc = rgbp * a; w = m.copy()
        for s in (4, 16, 60):
            b = np.stack([cv2.GaussianBlur(acc[..., k], (0, 0), s) for k in range(3)], 2); bw = cv2.GaussianBlur(w, (0, 0), s)[..., None]
            fill = b / np.maximum(bw, 1e-4)
            k = (m < .5)[..., None] & (bw > 1e-3) & (acc.sum(2, keepdims=True) < 1)
            acc = np.where(k, fill, acc)
        mean = (rgbp * a).sum((0, 1)) / np.maximum(a.sum(), 1); acc = np.where((acc.sum(2, keepdims=True) < 1) & (a < .5), mean, acc)
        out = np.concatenate([np.where(a > .5, rgbp, acc), im[..., 3:4]], 2)
        out = cv2.resize(out.astype(np.float32), (C, C), interpolation=cv2.INTER_AREA)
        q, p = divmod(cell, 4)
        atlas[q * C:(q + 1) * C, p * C:(p + 1) * C] = np.clip(out, 0, 255).astype(np.uint8)

    def cluster(cell, n, L, wr, shape, cols, bark, spread=.40):
        """Větvička s listím: tři vrstvy, spodní tmavé a chladné, horní světlé; mezi vrstvami měkký stín."""
        im = np.zeros((N, N, 4), np.uint8); cx = N / 2; tips = []
        for k in range(9):
            a = (k + r.uniform(-.35, .35)) / 9 * 2 * np.pi; R = N * spread * r.uniform(.72, 1); m = a + r.normal() * .25
            x1, y1, xm, ym = cx + np.cos(a) * R, cx + np.sin(a) * R, cx + np.cos(m) * R * .5, cx + np.sin(m) * R * .5
            tips.append((cx, cx, xm, ym, 6)); tips.append((xm, ym, x1, y1, 4))
            for s in (-1, 1): b = a + s * r.uniform(.45, .8); q = R * r.uniform(.25, .42); tips.append((xm, ym, xm + np.cos(b) * q, ym + np.sin(b) * q, 3))
        for t in tips: twig(im, *t[:4], t[4], bark)
        lay = 3
        for l in range(lay):
            if l:  # stín listů pod novou vrstvou
                sh = cv2.GaussianBlur(im[..., 3].astype(np.float32) / 255, (0, 0), 14)[..., None]; im[..., :3] = (im[..., :3] * (1 - .30 * sh)).astype(np.uint8)
            for k in range(n // lay):
                x0, y0, x1, y1, w = tips[r.integers(len(tips))]; q = r.uniform(.15, 1.05); a = np.arctan2(y1 - y0, x1 - x0) + r.choice([-1, 1]) * r.uniform(.2, 1.15)
                x, y = x0 + (x1 - x0) * q, y0 + (y1 - y0) * q; j = (l + k * lay / n) / lay
                c = np.array(cols[r.integers(len(cols))]) * (.50 + .62 * j) * r.uniform(.88, 1.14) * (np.array([.86, .97, 1.08]) * (1 - j) + np.array([1.08, 1.03, .88]) * j)
                leaf(im, x, y, a, L * r.uniform(.72, 1.18), L * wr * r.uniform(.8, 1.05), c, shape)
        put(cell, im)

    h = lambda *a: [rgb(q) for q in a]
    cluster(0, 560, 74, .30, 'oak', h('5d7530', '4c652a', '6d8238', '7a8a3e'), rgb('43352a'))
    cluster(1, 760, 50, .36, 'oval', h('70853f', '627836', '7f9148', '8a9449'), rgb('4a3a30'))
    cluster(3, 640, 56, .40, 'oval', h('58702f', '4a6129', '69803a'), rgb('43352a'))
    cluster(11, 540, 74, .30, 'oak', h('97703a', '86602f', 'a58443', '7d7a3c'), rgb('43352a'))

    # smrková větev: osa vodorovně, konec vpravo, větvičky visí
    im = np.zeros((N, N, 4), np.uint8)
    def jehlici(x, y, a, L, br, dens=3.2):
        """větvička s jehlicemi: spodní tmavé, horní světlé, na konci mladý výhonek"""
        twig(im, x, y, x + np.cos(a) * L, y + np.sin(a) * L, 5, rgb('4a3626'))
        for ph in (.62, 1.0):
            for q in np.arange(0, L, dens):
                u = q / max(L, 1)
                for s in (-1, 1):
                    c = rgb('46623a') * br * ph * r.uniform(.78, 1.22) + np.array([.05, .07, .01]) * u * u * ph
                    leaf(im, x + np.cos(a) * q, y + np.sin(a) * q, a + s * r.uniform(.42, 1.0) * (1 - .45 * u), r.uniform(20, 31) * (1 - .25 * u), 2.6, c, 'needle')
    y0 = N * .5; subs = []
    for k in range(26):
        t = (k + r.uniform(-.2, .2)) / 26; s = 1 if k % 2 else -1
        subs.append((N * (.03 + .86 * t), s * (1.02 - .30 * t + r.normal() * .06), (N * .47 * (1 - t) ** .8 + N * .05) * r.uniform(.80, 1.06) * min(1, .55 + t * 3)))
    for x, a, L in subs:                                     # nejdřív boční výhonky, pak hlavní větvičky přes ně
        for q in np.arange(.22, .92, .15):
            for s in (-1, 1): jehlici(x + np.cos(a) * L * q, y0 + np.sin(a) * L * q, a + s * r.uniform(.55, .8), L * .30 * (1.1 - q) + 16, .74, 4.2)
    for x, a, L in subs: jehlici(x, y0, a, L, 1.0)
    jehlici(N * .01, y0, 0, N * .95, 1.12)
    put(2, im)

    def blades(cell, n, cols, wid, hmin, hmax, lean, ear=None):
        im = np.zeros((N, N, 4), np.uint8)
        for k in range(n):
            x = N * r.uniform(.1, .9); H = N * r.uniform(hmin, hmax); ln = r.normal() * lean * N; c = np.array(cols[r.integers(len(cols))]) * (.6 + .5 * k / n)
            t = np.linspace(0, 1, 10); px = x + ln * t ** 2; py = N - 2 - H * t; w = wid * (1 - t ** 1.6) + .8
            for q in range(9):
                p = np.array([[px[q] - w[q], py[q]], [px[q] + w[q], py[q]], [px[q + 1] + w[q + 1], py[q + 1]], [px[q + 1] - w[q + 1], py[q + 1]]])
                cc = c * (.45 + .65 * t[q])
                cv2.fillPoly(im, [np.int32(p * 8)], u8(cc), cv2.LINE_AA, 3)
            if ear: ear(im, px[-1], py[-1], c)
        put(cell, im)

    blades(4, 230, h('6f8038', '5d7030', '86904a', '7d8a3c', '99955a'), 5.5, .28, .94, .15)
    def wheat(im, x, y, c):
        for q in range(9):
            for s in (-1, 1):
                leaf(im, x, y + q * 11, -np.pi / 2 + s * .5, 25, 6, rgb('d6b566') * r.uniform(.75, 1.1))
        for s in (-.25, 0, .25): twig(im, x, y, x + s * 60, y - 60, 1, rgb('cdb06a'))
    blades(5, 46, h('c2a259', 'b2924c', 'cfb068'), 4, .62, .86, .06, wheat)
    def flower(im, x, y, c):
        q = [rgb(k) for k in ('e8e4d8', 'd8b93a', 'b04a3c', '7d6fae')][r.integers(4)]
        for a in np.arange(0, 6.28, 1.05): leaf(im, x, y, a, 17, 6, q)
        cv2.circle(im, (int(x), int(y)), 5, (215, 180, 60, 255), -1)
    blades(13, 40, h('66782f', '7b8840'), 4, .3, .85, .12, flower)
    def reed(im, x, y, c): twig(im, x, y - 10, x, y + 70, 15, rgb('5a3d25'))
    blades(9, 34, h('7c8547', '95925a', '697a3c'), 8, .55, .85, .08, reed)

    # zelí
    im = np.zeros((N, N, 4), np.uint8)
    for k in range(30):
        R = N * .47 * (1 - k / 34); a = k * 2.4; j = k / 30; c = rgb('7f9a5e') * (.50 + .62 * j) + np.array([.05, .06, .03]) * j
        x, y = N / 2 + np.cos(a) * R * .10, N / 2 + np.sin(a) * R * .10
        th = np.linspace(-1, 1, 40); edge = (1 - .34 * th ** 2) * (1 + .035 * np.sin(th * 23 + k)) * R
        for f, m in ((1, .72), (.965, 1.06), (.80, 1.0), (.55, .90), (.30, .78)):
            q = [(x, y)] + [(x + np.cos(a + v * .74) * e * f, y + np.sin(a + v * .74) * e * f) for v, e in zip(th, edge)]
            cv2.fillPoly(im, [np.int32(np.array(q) * 8)], u8(c * m), cv2.LINE_AA, 3)
        for v in (-.5, -.25, 0, .25, .5): twig(im, x, y, x + np.cos(a + v) * R * (.9 - .5 * abs(v)), y + np.sin(a + v) * R * (.9 - .5 * abs(v)), 5 if v == 0 else 2, c * 1.28 + .03)
    put(10, im)

    # celý smrk z boku (výplň koruny a vzdálené stromy)
    im = np.zeros((N, N, 4), np.uint8); cx = N / 2
    twig(im, cx, N - 2, cx, 12, 12, rgb('4a3626'))
    for lay in range(3):
        for k in range(20):
            t = k / 19; y = N * (.02 + .90 * t); R = N * (.03 + .45 * t ** .85) * r.uniform(.66, 1.06) * (1 - .30 * (2 - lay))
            for s in (-1, 1):
                a = .42 + .30 * t + r.normal() * .08; n = int(R / 4.5) + 2
                for q in range(n):
                    u = (q + r.random()) / n; x0 = cx + s * R * u; y0 = y + np.tan(a) * R * u * .55 + r.normal() * 4 * (1 - u)
                    c = rgb('4d683c') * (.42 + .30 * lay * .5 + .42 * u) * r.uniform(.75, 1.25)
                    for z in range(4):
                        b = (a if s > 0 else np.pi - a) + r.uniform(-.8, 1.1) * s
                        leaf(im, x0, y0, b, r.uniform(20, 40), 4.5, c, 'needle')
    put(14, im)

    def opaque(cell, name, mul=None):
        t = cv2.imread(f'{OUT}/{name}_c.jpg')[..., ::-1].astype(np.float32); t = cv2.resize(t, (N, N))
        if mul is not None: t = mul(t)
        put(cell, np.concatenate([t, np.full((N, N, 1), 255, np.float32)], 2).copy())
    opaque(7, 'bark')
    opaque(12, 'bark', lambda t: np.clip(t * [1.12, .92, .8], 0, 255))
    def birch(t):
        g = t.mean(2, keepdims=True) / 255; d = cv2.resize(fbm(310, 1.6, 6, 140, 1, 6).T.copy(), (N, N))[..., None]
        return np.clip(np.where(d > 1.35, 55, 205 + 25 * d) * (.75 + .5 * g) * [1, .98, .93], 0, 255)
    opaque(8, 'bark', birch)
    cv2.imwrite(f'{OUT}/foliage.png', cv2.cvtColor(atlas, cv2.COLOR_RGBA2BGRA), [cv2.IMWRITE_PNG_COMPRESSION, 9])


def run(n): globals()[n]()


ALL = [plaster, timber, planks, rubble, ashlar, brick, thatch, tiles, shingles, cobble, dirt, grass, litter, rock, gravel,
       soil, straw, cloth, iron, plain, bark, rings, wicker, glass, foliage]
if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    os.makedirs(OUT, exist_ok=True)
    todo = [f for f in ALL if len(sys.argv) < 2 or f.__name__ in sys.argv[1:]]
    with ProcessPoolExecutor(os.cpu_count()) as ex:  # foliage čte hotovou kůru, proto až nakonec
        list(ex.map(run, [f.__name__ for f in todo if f is not foliage]))
    if foliage in todo: foliage()
