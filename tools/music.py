# Composes the invitation's music from nothing: raga Hamsadhwani, 8-beat cycle, Sa = D.
# python tools/music.py <out.wav>  (then: ffmpeg -i out.wav -b:a 128k assets/audio/griha-pravesam.mp3)
# Timed to the film: lamps climb at 12.6 s, sunrise 18-24 s, gate 29.4 s, doors 35-40.6 s, card at 40.6 s.
import sys
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.ndimage import gaussian_filter1d

SR = 44100
BEAT = .7
T0 = 12.6                       # first downbeat with drums
LOOP = 40.6                     # the card; the piece repeats from here
END = LOOP + 8 * 8 * BEAT       # 85.4 s
N = int((END + 4) * SR)
rng = np.random.default_rng(66)
SA = 146.83
RATIO = [1, 9 / 8, 5 / 4, 3 / 2, 15 / 8]          # S R G P N


def hz(d, octv=0):
    return SA * RATIO[d % 5] * 2 ** (d // 5 + octv)


def bar(b, beat=0.):
    return T0 + (b * 8 + beat) * BEAT


class Bus:
    def __init__(self):
        self.d = np.zeros((2, N))

    def add(self, x, t, g=1., pan=0.):
        i = int(t * SR)
        if i < 0 or i >= N:
            return
        x = x[:N - i]
        a = (pan + 1) * np.pi / 4
        self.d[0, i:i + len(x)] += x * g * np.cos(a) * 1.414
        self.d[1, i:i + len(x)] += x * g * np.sin(a) * 1.414


def lp(x, f, o=2):
    return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)


def hp(x, f, o=2):
    return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)


def bp(x, a, b, o=2):
    return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x)


def T(d):
    return np.arange(int(d * SR)) / SR


# ---------- instruments ----------
def tanpura(f, dur=5.):
    """Long string with the slow opening of overtones (jivari)."""
    t = T(dur)
    x = np.zeros_like(t)
    for k in range(1, 34):
        if f * k > 9000:
            break
        bloom = np.exp(-((t - .05 * k ** .75) / (.35 + .5 / k ** .3)) ** 2) * .9 + np.exp(-t * (.7 + .02 * k)) * .5
        x += np.sin(2 * np.pi * f * k * (1 + 2e-5 * k * k) * t + rng.uniform(0, 6.28)) * bloom / k ** .78
    return x * np.minimum(1, t / .012) * np.minimum(1, (dur - t) / .8) * .16


def veena(path, dur, bright=1., decay=1.):
    """path: list of (time, frequency), glided between, so the meend and gamaka are real pitch bends."""
    t = T(dur)
    ts, fs = zip(*path)
    f = 2 ** gaussian_filter1d(np.interp(t, ts, np.log2(fs)), .012 * SR)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.zeros_like(t)
    f0 = fs[0]
    for k in range(1, 26):
        if f0 * k > 10000:
            break
        a = abs(np.sin(np.pi * k * .137)) / k ** (1.05 - .15 * bright)
        a *= 1 + .9 * np.exp(-((f0 * k - 620) / 260) ** 2) + .6 * np.exp(-((f0 * k - 2300) / 600) ** 2)
        x += a * np.sin(k * ph + k * .3) * (np.exp(-t * (1.0 + .23 * k) * decay) + .16 * np.exp(-t * .55 * decay) / k)
    pick = bp(rng.standard_normal(len(t)), 1500, 5200) * np.exp(-t * 260) * .16
    return (x * np.minimum(1, t / .003) + pick) * np.minimum(1, (dur - t) / .06).clip(0) * .42


def flute(notes, dur):
    """notes: (start, length, frequency, loudness): one breath, sliding between notes."""
    t = T(dur)
    P = []
    amp = np.zeros_like(t)
    for s, l, f, a in notes:
        P += [(s, f), (s + l * .96, f)]
        i, j = int(s * SR), min(int((s + l) * SR), len(t))
        u = np.arange(j - i) / SR
        amp[i:j] = a * (.72 + .28 * np.minimum(1, u / .16)) * (1 - .22 * (u / max(l, .01)) ** 3)
        amp[i:i + int(.018 * SR)] *= .55
    ts, fs = zip(*P)
    f = gaussian_filter1d(np.interp(t, ts, np.log2(fs)), .022 * SR)
    amp = gaussian_filter1d(amp, .022 * SR)
    # vibrato that arrives late in long notes
    dep = np.zeros_like(t)
    for s, l, _, _ in notes:
        if l > .6:
            i, j = int(s * SR), min(int((s + l) * SR), len(t))
            u = np.arange(j - i) / SR
            dep[i:j] = np.clip((u - .28) / .5, 0, 1)
    dep = gaussian_filter1d(dep, .03 * SR)
    vib = np.sin(2 * np.pi * np.cumsum(5.1 + .3 * np.sin(t * 1.7)) / SR)
    ph = 2 * np.pi * np.cumsum(2 ** (f + vib * dep * .013)) / SR
    br = amp * (1 + .1 * vib * dep)
    x = np.sin(ph) + .34 * br * np.sin(2 * ph + .4) + .17 * br ** 1.5 * np.sin(3 * ph + 1) + .05 * br ** 2 * np.sin(4 * ph) + .03 * br ** 2 * np.sin(5 * ph)
    n = rng.standard_normal(len(t))
    air = bp(n, 900, 5200) * .045 + hp(n, 5000) * .012
    return (x * br + air * br * (1.1 + .3 * vib)) * .3


def strings(chord, dur, att=1.4, rel=1.6, cut=1900):
    """A bowed section: many slightly different players."""
    t = T(dur)
    L, Rr = np.zeros_like(t), np.zeros_like(t)
    for f in chord:
        for v in range(5):
            det = 2 ** (rng.normal(0, 5.5) / 1200)
            ph = 2 * np.pi * np.cumsum(f * det * (1 + .0022 * np.sin(2 * np.pi * rng.uniform(4.6, 5.8) * t + rng.uniform(0, 6)))) / SR
            x = sum(np.sin(k * ph + rng.uniform(0, 6)) / k ** 1.12 for k in range(1, 13) if f * k < 6500)
            p = rng.uniform(.15, .85)
            L += x * (1 - p)
            Rr += x * p
    e = np.minimum(1, t / att) ** 1.5 * np.clip((dur - t) / rel, 0, 1) ** 1.2
    return [lp(q, cut) * e * .035 for q in (L, Rr)]


def bell(f=587.33, dur=6., g=1.):
    t = T(dur)
    x = sum(a * np.sin(2 * np.pi * f * m * t + rng.uniform(0, 6)) * np.exp(-t / d) for m, a, d in
            [(.5, .35, 3.4), (1, .8, 2.6), (1.004, .5, 2.4), (2.01, .5, 1.6), (2.74, .32, 1.2), (4.08, .2, .7), (5.43, .13, .45), (6.8, .07, .3)])
    return x * np.minimum(1, t / .002) * .22 * g


def manjira(open_=True):
    t = T(1.3 if open_ else .12)
    x = sum(a * np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) for f, a in [(2960, 1), (2978, .9), (4710, .6), (6230, .5), (7990, .35), (9650, .2)])
    return x * np.exp(-t * (4.5 if open_ else 45)) * np.minimum(1, t / .001) * .06


# mridangam: the right head rings on Sa, the left head is a soft falling bass
def m_right(kind):
    t = T(.55)
    F = SA * 2
    if kind == 'din':       # open, ringing
        x = sum(a * np.sin(2 * np.pi * F * m * t) * np.exp(-t * d) for m, a, d in [(1, 1, 7), (2, .55, 9), (3, .32, 13), (4, .16, 18), (5, .08, 24)])
    elif kind == 'nam':     # rim, bright
        x = sum(a * np.sin(2 * np.pi * F * m * t) * np.exp(-t * d) for m, a, d in [(1, .25, 16), (2, .9, 12), (3, .7, 15), (4, .4, 20), (5, .25, 28)])
    else:                   # ta, ki: closed
        x = sum(a * np.sin(2 * np.pi * F * m * t) * np.exp(-t * d) for m, a, d in [(1.3, .5, 60), (2.6, .4, 75), (4.1, .3, 90)])
    n = rng.standard_normal(len(t))
    return (x + bp(n, 1200, 6500) * np.exp(-t * 170) * (.5 if kind != 'ta' else .8)) * np.minimum(1, t / .0008) * .4


def m_left(big=1.):
    t = T(.7)
    f = 73.4 * (1 + .55 * np.exp(-t * 26) + .10 * np.exp(-t * 5))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = (np.sin(ph) + .35 * np.sin(2 * ph) * np.exp(-t * 9)) * np.exp(-t * 6.2)
    return (x + lp(rng.standard_normal(len(t)), 500) * np.exp(-t * 80) * .6) * np.minimum(1, t / .002) * .62 * big


print('instruments')
drone, vee, flu, pad, drum, shine = [Bus() for _ in range(6)]

# ---------- tanpura all through ----------
t = 0.
i = 0
while t < END + .5:
    f = [hz(3, -1), hz(5, -1), hz(5, -1) * 1.0015, hz(0, -1)][i % 4]
    g = min(1, .35 + t / 5) * (1 - .75 * np.clip((t - END + 3) / 3, 0, 1))
    drone.add(tanpura(f), t, g * .55, [-.35, .3, -.15, .1][i % 4])
    t += BEAT * (1 if i % 4 < 3 else 2)
    i += 1

# ---------- opening, free time: a bell, the veena wakes, the flute answers ----------
shine.add(bell(g=1), .9, .8)
shine.add(bell(293.66, 7), .9, .5)


def vline(notes, t, g=1., octv=0, bright=1., pan=-.18):
    """notes: (degree, seconds, ornament)"""
    for d, l, o in notes:
        if d is None:
            t += l
            continue
        f = hz(d, octv)
        up, dn = hz(d + 1, octv), hz(d - 1, octv)
        p = {'': [(0, f), (l, f)],
             'slide': [(0, dn), (.09, dn), (.2, f), (l, f)],
             'fall': [(0, up), (.07, up), (.17, f), (l, f)],
             'gam': [(0, f), (.16, f)] + [(.16 + .085 * k, f * (up / f) ** (.55 if k % 2 else 0)) for k in range(1, 7)] + [(.8, f), (l, f)],
             'meend': [(0, f), (l * .45, f), (l * .7, up), (l * .95, up)]}[o]
        p = sorted((min(a, l + 1.5), b) for a, b in p)
        vee.add(veena(p, min(l + 1.6, 4.5), bright), t + rng.normal(0, .004), g * rng.uniform(.93, 1.05), pan)
        t += l


vline([(0, 1.0, 'slide'), (2, .45, ''), (3, 1.5, 'gam')], 2.1, .8)
vline([(4, .4, ''), (3, .4, ''), (2, .4, 'fall'), (1, .5, ''), (0, 1.6, 'slide')], 8.4, .8)


def fline(notes, t, g=1., octv=1, pan=.2):
    """notes: (degree, beats); a None is a breath."""
    ph, s, st = [], 0., None
    for d, b in list(notes) + [(None, 0)]:
        if d is None:
            if ph:
                L = ph[-1][0] + ph[-1][1]
                flu.add(flute(ph, L + .12), st, g, pan)
            ph, st = [], None
        else:
            if st is None:
                st = t + s
            ph.append((t + s - st, b, hz(d, octv), 1.))
        s += b


fline([(3, 1.3), (4, .3), (5, 1.7), (None, .3), (4, .35), (5, .25), (6, .5), (5, .9)], 5.2, .62)
fline([(3, .35), (4, .35), (5, 1.1)], 11.0, .55)

# ---------- the tune (original), in half beats ----------
A1 = [(5, 1.5), (4, .5), (3, 1), (2, 1), (3, 2), (2, .5), (1, .5), (2, 1)]
A2 = [(1, 1), (2, .5), (3, .5), (4, 1.5), (3, .5), (5, 3), (None, 1)]
B1 = [(7, 1.5), (6, .5), (5, 1), (6, 1), (7, 2), (6, .5), (5, .5), (4, 1)]
B2 = [(3, 1), (4, .5), (5, .5), (6, 1), (4, .5), (3, .5), (4, .5), (6, .5), (5, 3)]
C1 = [(2, .5), (3, .5), (4, .5), (3, .5), (5, 1), (4, 1), (3, .5), (4, .5), (3, .5), (2, .5), (3, 2)]
C2 = [(5, .5), (6, .5), (7, .5), (6, .5), (8, 1), (7, 1), (6, .5), (7, .5), (6, .5), (5, .5), (4, 1), (5, 1)]


def orn(line, seed=0):
    r = np.random.default_rng(seed)
    out = []
    for d, b in line:
        o = ''
        if d is not None:
            o = ('gam' if b >= 1.5 else r.choice(['slide', 'fall', ''])) if b >= 1 else ''
        out.append((d, b * BEAT, o))
    return out


def V(line, b, g=1., **k):
    vline(orn(line, b), bar(b), g, **k)


def Fl(line, b, g=.8, octv=1):
    fline([(d, x * BEAT) for d, x in line], bar(b), g, octv)


V([(0, 1), (2, .5), (3, .5), (2, 1), (1, 1), (0, 1), (None, .5), (3, .5), (4, 1), (3, 1)], 0, .85)
V(A1, 1)
V(A2, 2)
Fl([(None, 4.5), (3, .5), (4, .5), (6, .5), (5, 2)], 1, .5)
Fl(A2, 2, .75)
V(B1, 3, octv=0)
Fl(B1, 3, .8)
# towards the doors: rising calls
V([(3, .5), (4, .5), (5, 1), (4, .5), (5, .5), (6, 1), (5, .5), (6, .5), (7, 1), (6, .25), (7, .25), (8, .25), (9, .25), (8, .5), (9, .5)], 4, 1.05)
Fl([(5, 2), (6, 2), (7, 2), (9, 2)], 4, .85)
# the card: tune in full, then a gentler round, then home
V(A1, 5, 1.05), Fl(A1, 5, .85)
V(A2, 6, 1.05), Fl(A2, 6, .85)
V(B1, 7), Fl(B1, 7, .8)
V(B2, 8), Fl(B2, 8, .85)
V(C1, 9, .9)
Fl(C2, 10, .8)
V(C2, 11, .85, octv=0)
Fl([(None, 4), (3, 1), (4, 1), (5, 2)], 11, .55)
Fl([(3, 1), (2, .5), (1, .5), (2, 2), (1, .5), (4, .5), (5, 3)], 12, .7)
V([(5, 1), (4, 1), (3, 1), (2, 1), (1, 1), (0, 3)], 12, .8)

# santoor-like sparkle, from the sunrise
print('strings')
arp = {'S': [0, 2, 3, 5, 7, 5, 3, 2], 'N': [2, 3, 4, 7, 8, 7, 4, 3], 'P': [1, 3, 4, 6, 8, 6, 4, 3]}
plan = {1: 'SS', 2: 'NS', 3: 'SN', 4: 'NP', 5: 'SS', 6: 'PS', 7: 'SN', 8: 'PS', 9: 'SN', 10: 'NP', 11: 'PS', 12: 'PS'}
chords = {'S': [0, 3, 5, 7], 'N': [2, 4, 7, 8], 'P': [1, 3, 4, 8]}
for b, pl in plan.items():
    lvl = {1: .16, 2: .3, 3: .34, 4: .4, 5: .42, 6: .42, 7: .36, 8: .36, 9: .2, 10: .24, 11: .24, 12: .12}[b]
    for h, c in enumerate(pl):
        for k in range(8):
            f = hz(arp[c][k], 1)
            shine.add(veena([(0, f), (1, f)], 1.1, 1.5, 2.2), bar(b, h * 4 + k * .5) + rng.normal(0, .005), lvl * (.8 + .3 * (k % 4 == 0)), .5 * np.sin(k * 1.3 + h))
        g = {1: .55, 2: .85, 3: .8, 4: 1.05, 5: 1.1, 6: 1.1, 7: .9, 8: .95, 9: .5, 10: .65, 11: .65, 12: .55}[b]
        x = strings([hz(d, 0) for d in chords[c]] + [hz({'S': 0, 'N': 2, 'P': 3}[c], -1)], 4 * BEAT + 1.5, .7 if b > 1 else 2., 1.5, 1500 + 700 * (b in (4, 5, 6)))
        i = int((bar(b, h * 4) - .25) * SR)
        for ch in (0, 1):
            q = x[ch][:N - i]
            pad.d[ch, i:i + len(q)] += q * g

# ---------- mridangam and manjira ----------
print('drums')
S = {'T': ('l', 1.), 't': ('l', .55), 'D': ('din', .8), 'd': ('din', .5), 'N': ('nam', .75), 'n': ('nam', .42), 'k': ('ta', .4), 'K': ('ta', .62)}


def drums(pat, b, g=1., at=0., step=.25):
    """one character per quarter beat; '.' rests; '(xy)' together"""
    i = 0
    tm = at
    while i < len(pat):
        c = pat[i]
        if c == ' ':
            i += 1
            continue
        if c == '(':
            j = pat.index(')', i)
            grp = pat[i + 1:j]
            i = j
        else:
            grp = c
        for q in grp:
            if q in S:
                k, v = S[q]
                x = m_left() if k == 'l' else m_right(k)
                drum.add(x, bar(b, tm) + rng.normal(0, .003), g * v * rng.uniform(.88, 1.08), -.12 if k == 'l' else .14)
        tm += step
        i += 1


soft = '(TD)...n.k. n...(tn).k. (TD).k.n... N.k.(tn).kk'
full = '(TD).k.N.kk n.D.(tn).k. (TD).kkN.k. N.kn(tD).kk'
fullb = '(TD).kkN.k. (tn)kn.D.k. (TD)kn.N.kk DkN.(TN)kkk'
drums(soft, 0, .6)
drums(soft, 1, .75)
drums(full, 2, .9)
drums(fullb, 3, .95)
# build with a tihai: the same phrase three times, landing as the doors stand open
drums('(TD).kkN.kk (TD).kkN.kk', 4, .95)
ph = '(TD)kN.D'
for r, at in enumerate((4., 5.333, 6.667)):
    drums('(TD)kN(tD)kN(TN)', 4, .95 + .1 * r, at, 1.333 / 8)
for b in (5, 6, 7, 8):
    drums(full if b % 2 else fullb, b, 1.)
drums(soft, 9, .7)
drums(full, 10, .75)
drums(full, 11, .75)
drums('(TD)...n.k. n...(tn)... (TD)...n... (TD)', 12, .55)
for b in range(1, 12):
    for q in range(0, 8, 2):
        shine.add(manjira(True), bar(b, q), .5 if 2 <= b <= 8 else .28, .35)
        shine.add(manjira(False), bar(b, q + 1), .35 if 2 <= b <= 8 else .2, .35)
for tt, g in ((T0 + 5.6 * 2, .4), (LOOP, 1.), (END - .02, .45)):
    shine.add(bell(g=g), tt, .75)
    shine.add(bell(293.66, 7, g), tt, .5)

# ---------- hall and mix ----------
print('mix')
L = int(2.9 * SR)
tt = np.arange(L) / SR
ir = np.stack([lp(rng.standard_normal(L), 5200, 1) * np.exp(-tt * 2.5) * np.minimum(1, tt / .015) for _ in range(2)])
ir = np.stack([hp(q, 180) for q in ir])
ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
lev = lambda b: b.d / (np.sqrt((b.d[:, int(15 * SR):int(80 * SR)] ** 2).mean()) + 1e-9)
mix = {'drone': (drone, .30, .25), 'vee': (vee, .92, .30), 'flu': (flu, .74, .55), 'pad': (pad, .52, .45), 'drum': (drum, .74, .16), 'shine': (shine, .34, .55)}
dry, wet = np.zeros((2, N)), np.zeros((2, N))
for n, (b, g, s) in mix.items():
    x = lev(b) * g
    dry += x
    wet += x * s
wet = np.stack([fftconvolve(wet[c], ir[c])[:N] for c in (0, 1)])
out = np.stack([hp(q, 32) for q in dry + wet * .85])
out /= np.sqrt((out[:, int(41 * SR):int(75 * SR)] ** 2).mean()) / .16
# slow level control, then a soft ceiling
env = gaussian_filter1d(np.sqrt((out ** 2).mean(0))[::441], 40)
gain = np.interp(np.arange(N), np.arange(len(env)) * 441, np.clip(.17 / np.maximum(env, .05), .75, 1.25))
out = np.tanh(out * gain * 1.15) * .86
t = np.arange(N) / SR
out *= np.minimum(1, t / .6) * np.clip((END + 3.8 - t) / 3.2, 0, 1)
import wave
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2), w.setsampwidth(2), w.setframerate(SR)
    w.writeframes((np.clip(out.T, -1, 1) * 32767).astype('<i2').tobytes())
print('seconds', N / SR, 'peak', abs(out).max())
for a in range(0, int(END), 7):
    q = out[:, a * SR:(a + 7) * SR]
    print(a, round(20 * np.log10(np.sqrt((q ** 2).mean())), 1), 'dB')
