#!/usr/bin/env python3
"""Hospodská hudba a skutečné nahrávky ohně a hostů → js/nahravky.js

python3 -I tools/zvuky/hudba.py <složka se zdroji> <kam uložit poslech>

Zdroje (všechny jsou volné dílo nebo CC0):
  vcsl/            nahrané nástroje, github.com/sgossner/VCSL (CC0)
  fireplace.ogg    krb, nahrál ezwa (volné dílo), github.com/rafaelmardojai/blanket
  coffee-shop.ogg  ruch hospody, nahrál stephan (volné dílo), tamtéž
Noty: Mutopia (CC0) – Vincenzo Galilei: Saltarello; Thoinot Arbeau: Belle qui tiens ma vie, 1588.
"""
import sys, os, re, glob, subprocess, base64, json
import numpy as np
from scipy import signal

SR = 32000
Z, VEN = sys.argv[1], sys.argv[2]
KOREN = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
r = np.random.default_rng(1588)


def nacti(f, sr=SR):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '2', '-ar', str(sr), '-'], stdout=subprocess.PIPE, check=True).stdout
    return np.frombuffer(b, np.float32).reshape(-1, 2).astype(float)


def zacatek(x, k=.04):
    e = np.abs(x).max(1); m = e.max(); i = int(np.argmax(e > m * k)); return x[max(0, i - int(.004 * SR)):]


def vyska(x, od, do):
    """skutečný základní kmitočet nahrávky v okolí čekané noty"""
    m = x.mean(1); a = int(.12 * SR); m = m[a:a + 16384]
    m = m * np.hanning(len(m)); n = 1 << 17; S = np.abs(np.fft.rfft(m, n)) + 1e-9; f = np.fft.rfftfreq(n, 1 / SR)
    k = np.geomspace(od, do, 3000); s = sum(np.interp(k * h, f, S) ** .5 / h ** .4 for h in (1, 2, 3, 4)); return k[np.argmax(s)]


T = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)


class Nastroj:
    def __init__(s, vzor, posun=0, k=.04):
        s.v = []
        for f in sorted(glob.glob(os.path.join(Z, 'vcsl', vzor), recursive=True)):
            q = re.findall(r'_([A-G])(#?)(\d)(?:_|\.)', os.path.basename(f)); n, kr, o = q[0]; m = 12 * (int(o) + 1) + T[n] + (kr == '#') + posun
            x = zacatek(nacti(f), k); h = 440 * 2 ** ((m - 69) / 12); z = vyska(x, h * .92, h * 1.09); s.v.append((69 + 12 * np.log2(z / 440), x / np.abs(x).max(), m))
        assert s.v, vzor

    def nota(s, m, d, dozvuk=.08, utlum=None, nabeh=0):
        """nota výšky m, dlouhá d sekund"""
        p, x, _ = min(s.v, key=lambda q: abs(q[0] - m) + r.uniform(0, .4)); k = 2 ** ((m - p) / 12); n = min(int((d + dozvuk) * SR), int((len(x) - 2) / k))
        i = np.arange(n) * k; j = i.astype(int); w = (i - j)[:, None]; y = x[j] * (1 - w) + x[j + 1] * w; t = np.arange(n) / SR
        e = np.clip((d + dozvuk - t) / dozvuk, 0, 1) ** 1.5
        if utlum: e = e * np.exp(-t / utlum)
        if nabeh: e = e * np.clip(t / nabeh, 0, 1)
        return y * e[:, None]


def rana(vzor): return [(lambda x: x / np.abs(x).max())(zacatek(nacti(f))[:int(1.2 * SR)]) for f in sorted(glob.glob(os.path.join(Z, 'vcsl', vzor), recursive=True))]


def noty(t, nahoru):
    """LilyPond \\relative → seznam (takt od začátku ve čtvrtkách, výška, délka)"""
    P = 'cdefgab'; Q = [0, 2, 4, 5, 7, 9, 11]; st, ok = 0, nahoru; L = 4; o = []; c = 0
    for n, a, z, d, te in re.findall(r"([a-gR])(is|es|s)?([',]*)(\d+)?(\.?)(?=[\s~(\[\]\)|]|$)", re.sub(r'%.*', '', t)):
        if d: L = 4 / int(d) * (1.5 if te else 1)
        if n == 'R': c += L; continue
        i = P.index(n); u = (i - st) % 7; u = u if u <= 3 else u - 7; ok += (st + u) // 7; st = i; ok += z.count("'") - z.count(','); m = 12 * (ok + 1) + Q[i] + dict(zip(('is', 'es', 's'), (1, -1, -1))).get(a, 0); o.append((c, m, L)); c += L
    return o, c


SALT, sd = noty("""d8 ( e ) fis4 g | a2 b4 | g4 e a | fis2. | e8( d) e( fis) g( e) | fis2 g4 | g4 e e8 ( fis) | d2. |
 d8 ( e ) fis4 g | a2 b4 | g4 e a | fis2. | e8( d) e( fis) g( e) | fis4 e8[ fis] g[ fis] | e8[ d] cis[ d] e[ fis] | d2. |
 fis4 e d | fis2. | fis4 e d | a'2. | fis4 e d | a'2 g4 | g4 e4. fis8 | d2. |
 g8 ( fis) e4 d | fis2. | g8( fis) e4 d | a'2. | e8( d) e( fis) g( e) | fis4 g8[ fis] e[ d] | cis[ b] cis[ d] e[ fis] | d2.""", 4)
assert sd == 96, sd
A1 = "g2 | g4 fis | g a | bes2 | bes4 d | c bes | bes a | bes2 |"; A2 = "bes2 | a4 a | g g | {} | d2 | e8( f) g4 | g fis | g2 |"
SUP, bd = noty(A1 + A1.replace('g2', "g2", 1) + A2.format('f2') + A2.format('fis2'), 5)
C1 = "d2 | d4 d | d f | f2 | f4 f | e f | g f | f2 |"; C2 = "{} | f4 f | d es | d2 | f2 | "
CON, b1 = noty(C1 + C1 + C2.format('f2') + "c4 d | d d | b2 | " + C2.format('bes2') + "e4 d | d d | d2 |", 4)
B1 = "bes2 | bes4 a | bes c | d2 | d4 bes | g d' | c c | d2 |"; B2 = "d2 | c4 d | bes c | a2 | bes2 | g4 bes | a a | g2 |"
TEN, b2 = noty(B1 + B1 + B2 + B2, 4)
D1 = "g{}2 | g4 d | g f | bes,2 | bes4 bes | c d | es f | bes,2 |"; D2 = "bes'2 | f4 d | g c, | d2 | bes | c4 g | d' d | g,2 |"
BAS, b3 = noty(D1.format('') + D1.format("") + D2 + D2, 4)
assert bd == b1 == b2 == b3 == 64, (bd, b1, b2, b3)

for t in range(0, 64):  # kontrola opisu: souzvuky na každé době
    h = [[m for c, m, d in V if c <= t < c + d][0] for V in (SUP, CON, TEN, BAS)]
    if any((x - h[3]) % 12 in (1, 2, 6, 10, 11) for x in h[:3]): print('  drsný souzvuk, doba', t, h)

ALL = '**/'
flet = Nastroj(ALL + 'Baroque Soprano Recorder/Sustain/*.wav', 12, .3); tenf = Nastroj(ALL + 'Baroque Tenor Recorder/Sustain/*.wav', 12, .3); harfa = Nastroj(ALL + 'Folk Harp/*v2*.wav', 12); drnk = Nastroj(ALL + 'Strumstick/Finger/*vl2*.wav', 12)
for n, i in (('flétna', flet), ('tenor', tenf), ('harfa', harfa), ('drnk', drnk)): print(n, 'rozsah %.0f–%.0f' % (min(q[0] for q in i.v), max(q[0] for q in i.v)), 'odchylka od jména', [round(q[0] - q[2], 1) for q in i.v][:14])
buben = rana('**/Frame Drum/HDrumL_Hit_v2*.wav'); malyb = rana('**/Frame Drum/HDrumS_Hit_v2*.wav'); tlum = rana('**/Frame Drum/HDrumL_HitMuted_v2*.wav'); tamb = rana('**/Tambourine 1/*Shake*.wav') + rana('**/Tambourine 1/*Hit_v1*.wav'); tlesk = rana('**/Claps/Clap_rr*.wav')

DELKA = 0; stopa = {}


def dej(kam, t, y, v, pan=0):
    a = stopa.setdefault(kam, np.zeros((int(200 * SR), 2))); i = int((t + max(-.008, min(.008, r.normal(0, .004)))) * SR); i = max(0, i); y = y * v * [min(1, 1 - pan), min(1, 1 + pan)]; a[i:i + len(y)] += y


def melodie(kam, ins, N, t0, q, v, pan, up=0, zdob=0, takt=3, foukaci=True):
    for k, (c, m, d) in enumerate(N):
        s = d * q; duraz = 1.12 if c % takt == 0 else .94; kon = k + 1 == len(N) or d >= 2.9; dl = s * (.80 if kon else .9 if d >= 1 else .97)
        if zdob and d >= 1 and not kon and r.random() < zdob:  # nátryl: nota – horní soused – nota
            h = m + 2 if (m + 2) % 12 in (2, 4, 6, 7, 9, 11, 1) else m + 1
            for j, (mm, dd) in enumerate(((m, .062), (h, .062), (m, dl - .124))): dej(kam, t0 + c * q + j * .062, ins.nota(mm + up, dd, .03 if j < 2 else .06, nabeh=.008), v * duraz * (.9 if j == 1 else 1), pan)
            continue
        dej(kam, t0 + c * q, ins.nota(m + up, dl, .06, nabeh=.012) if foukaci else ins.nota(m + up, max(s, .5), .35, .9), v * duraz * r.uniform(.93, 1.05), pan)


def salt(t0, q, i):
    melodie('drnk', drnk, SALT, t0, q, .55 if i == 0 else .30, -.35, foukaci=False)
    if i: melodie('fletna', flet, SALT, t0, q, .34, .2, 12, .45 if i == 2 else .12)
    if i == 2: melodie('tenor', tenf, SALT, t0, q, .26, -.1, 0)
    for b in range(32):
        T0 = t0 + b * 3 * q; zav = b in (14, 22, 30)
        for j, m in enumerate((38, 45, 50)): dej('harfa', T0 + j * q, harfa.nota(m if not (zav and j == 1) else 45, 1.1, .5, 1.1), (.46, .30, .36)[j], .35)
        if i or b >= 16:
            dej('bici', T0, buben[b % len(buben)], .62, -.1); dej('bici', T0 + 2 * q, malyb[b % len(malyb)], .30, .1)
            if b % 4 == 3: dej('bici', T0 + 1.5 * q, tlum[0], .22, 0); dej('bici', T0 + 2.5 * q, malyb[-1], .22, .1)
        if i: dej('tamb', T0 + q, tamb[b % 2], .26, .45); dej('tamb', T0 + 2 * q, tamb[(b + 1) % 2], .34, .45)
        if i == 2 and b >= 16: dej('tlesk', T0, tlesk[b % len(tlesk)], .5, -.4); dej('tlesk', T0 + .012, tlesk[(b + 2) % len(tlesk)], .38, .5)
    return t0 + 96 * q


def belle(t0, q, i):
    melodie('fletna', flet, SUP, t0, q, .32, .2, 12, .25 if i else 0, 4); melodie('drnk', drnk, SUP, t0, q, .34, -.35, 0, 0, 4, False)
    if i: melodie('tenor', tenf, TEN, t0, q, .22, -.15, 12 if min(m for _, m, _ in TEN) < 55 else 0, 0, 4)
    for V, v, p in ((CON, .30, .1), (TEN, .30, .4), (BAS, .48, .3)):
        for c, m, d in V:
            for j in range(int(d * (2 if V is not BAS and i else 1))): # druhá sloka rozložené osminky
                k = .5 if V is not BAS and i else 1; dej('harfa', t0 + (c + j * k) * q + (.0 if V is BAS else .012), harfa.nota(m, 1., .5, 1.0), v * (1 if j == 0 else .6), p)
    for b in range(32):
        T0 = t0 + b * 2 * q; dej('bici', T0, buben[b % len(buben)], .55, -.1); dej('bici', T0 + q, malyb[0], .28, .1); dej('bici', T0 + 1.5 * q, malyb[-1], .22, .1)
        if i: dej('tamb', T0 + q, tamb[b % 2], .32, .45)
        if i and b >= 16: dej('tlesk', T0 + q, tlesk[b % len(tlesk)], .4, -.4)
    return t0 + 64 * q


t = .3; q = 60 / 178
for i in range(3): t = salt(t, q, i)
for j, m in enumerate((38, 45, 50, 57, 62)): dej('harfa', t + j * .03, harfa.nota(m, 2.2, .8, 1.4), .5, .3)
dej('bici', t, buben[0], .6); t += 2.9; q = 60 / 126
for i in range(2): t = belle(t, q, i)
for j, m in enumerate((43, 50, 55, 59, 67)): dej('harfa', t + j * .04, harfa.nota(m, 2.2, .8, 1.4), .45, .3)
KON = t + 3.0; print('délka', round(KON, 1))
mix = sum(stopa.values())
for k, a in stopa.items(): print(k, 'dB', round(20 * np.log10(np.sqrt((a[:int(KON * SR)] ** 2).mean()) + 1e-9), 1), 'špička', round(np.percentile(np.abs(a), 99.9), 2))
# místnost: krátké odrazy od dřevěných stěn
n = int(.7 * SR); ir = r.normal(size=(n, 2)) * np.exp(-np.arange(n) / SR / .13)[:, None]; ir[:int(.006 * SR)] = 0; ir = signal.sosfilt(signal.butter(2, [220, 4200], 'bandpass', fs=SR, output='sos'), ir, axis=0); ir /= np.sqrt((ir ** 2).sum(0)); mok = signal.fftconvolve(mix, ir, axes=0)[:len(mix)]
mix = mix + mok * .34; mix = mix[:int(KON * SR)]; w = int(.5 * SR); mix[-w:] *= np.linspace(1, 0, w)[:, None]
mix = signal.sosfilt(signal.butter(2, 45, 'highpass', fs=SR, output='sos'), mix, axis=0); mix *= .9 / np.percentile(np.abs(mix), 99.97); mix = np.tanh(mix * 1.02) * .93


def smycka(x, s):  # konec se prolne do začátku
    k = int(s * SR); w = np.linspace(0, np.pi / 2, k)[:, None]; y = x[:-k].copy(); y[:k] = x[:k] * np.sin(w) + x[-k:] * np.cos(w); return y


# oheň: skutečná prasknutí vystřižená z nahrávky (ta má v pozadí síťový brum) a nepravidelné dunění plamenů
o = nacti(os.path.join(Z, 'fireplace.ogg'))[int(.6 * SR):]; hp = lambda x, f: signal.sosfilt(signal.butter(6, f, 'highpass', fs=SR, output='sos'), x, axis=0); lp = lambda x, f, k=2: signal.sosfilt(signal.butter(k, f, 'lowpass', fs=SR, output='sos'), x, axis=0)
p = hp(o, 500); e = np.sqrt(signal.oaconvolve(p.mean(1) ** 2, np.ones(64) / 64, 'same')); zrna = []; e2 = e.copy()
for _ in range(90):  # nejsilnější prasknutí z nahrávky
    i = int(np.argmax(e2)); a, b = i - int(.004 * SR), i + int(.07 * SR); e2[max(0, i - 1600):i + 2600] = 0
    if a < 0 or b >= len(p) or e[i] < np.median(e) * 4: continue
    z = p[a:b] * (np.clip(np.arange(b - a) / 60, 0, 1) * np.exp(-np.arange(b - a) / SR / .016))[:, None]; zrna.append(z / np.abs(z).max())
print('prasknutí v nahrávce', len(zrna)); N = int(27 * SR); pr = np.zeros((N + SR, 2)); t = 0; hust = np.clip(1 + .5 * signal.resample(r.normal(size=27), N), .25, 2.2)
while t < N:
    k = r.uniform(.75, 1.35) if r.random() < .75 else r.uniform(.3, .6); z = zrna[r.integers(len(zrna))]; q = np.arange(0, len(z) - 1, k); z = np.stack([np.interp(q, np.arange(len(z)), z[:, c]) for c in (0, 1)], 1); v = min(1, .15 * (1 - r.random()) ** -.55); pan = r.uniform(-.7, .7); pr[t:t + len(z)] += z * v * [min(1, 1 - pan), min(1, 1 + pan)]; t += int(r.exponential(1 / (17 * hust[t])) * SR) + 1
pr = pr[:N]; hn = np.cumsum(r.normal(size=(N, 2)), 0); hn = signal.sosfilt(signal.butter(2, [70, 420], 'bandpass', fs=SR, output='sos'), hn, axis=0); hn /= hn.std()
am = lambda f: (lambda y: y / y.std())(signal.resample(r.normal(size=int(N / SR * f)), N)); ob = np.clip(1 + .22 * am(.8) + .20 * am(3.5) + .10 * am(9), .45, 2)[:, None]
sy = signal.sosfilt(signal.butter(2, [350, 1500], 'bandpass', fs=SR, output='sos'), r.normal(size=(N, 2)), axis=0); sy /= sy.std(); ob2 = ob ** 1.4
ohen = np.tanh((pr * .95 + hn * .040 * ob + sy * .017 * ob2) * 1.15) * .85; ohen = smycka(ohen, 1.5); ohen = ohen.mean(1, keepdims=True) * [1, 1]; ohen = np.tanh(ohen / np.percentile(np.abs(ohen), 99.97)) * .85

h = nacti(os.path.join(Z, 'coffee-shop.ogg')); h = lp(hp(h[int(.55 * SR):], 140), 2600); h = smycka(h, 1.2); h = h.mean(1, keepdims=True) * [1, 1]; h = np.tanh(h / np.percentile(np.abs(h), 99.9)) * .85

V = {}
for jm, x, kb, ch in (('hudba', mix, 64, 2), ('ohen', ohen, 56, 1), ('hoste', h, 32, 1)):
    f = os.path.join(VEN, jm + '.mp3'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-b:a', f'{kb}k', '-map_metadata', '-1', f], input=x[:, :ch].astype(np.float32).tobytes(), check=True); V[jm] = open(f, 'rb').read(); print(jm, round(len(x) / SR, 1), 's', len(V[jm]) // 1000, 'kB', 'rms', round(20 * np.log10(np.sqrt((x ** 2).mean())), 1))
with open(os.path.join(KOREN, 'js', 'nahravky.js'), 'w') as f:
    f.write('// Vyrobeno skriptem tools/zvuky/hudba.py, ručně neupravovat. Zdroje jsou volné dílo nebo CC0, viz hlavička skriptu.\n')
    for k, b in V.items(): f.write(f'export const {k} = "{base64.b64encode(b).decode()}";\n')
