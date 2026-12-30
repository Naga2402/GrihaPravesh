# Composes the invitation's music from nothing: raga Mohana, 8-beat cycle, Sa = D.
# python tools/music.py <out.wav>  (then: ffmpeg -i out.wav -b:a 160k assets/audio/griha-pravesam.mp3)
# 137 beats a minute, bars of 8 beats = 3.5 s. Bar 0 at 2.1 s, lamps 12.6 s (bar 3), doors 37-40.6 s, card at 40.6 s (bar 11).
import sys
from functools import lru_cache
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.ndimage import gaussian_filter1d

SR = 44100
BEAT = .4375
T0 = 2.1                        # first full bar
LOOP = 40.6                     # the card; the piece repeats from here
END = LOOP + 12 * 8 * BEAT      # 82.6 s
N = int((END + 4) * SR)
rng = np.random.default_rng(66)
SA = 146.83
RATIO = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3]           # S R G P D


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


# ---------- wedding-band instruments ----------
def violins(notes, dur):
    """Four violins in unison, as in old film orchestras: they slide between notes and swell on long ones."""
    t = T(dur)
    P, amp, dep = [], np.zeros_like(t), np.zeros_like(t)
    for s, l, f, a in notes:
        P += [(s, f), (s + l * .9, f)]
        i, j = int(s * SR), min(int((s + l) * SR), len(t))
        u = np.arange(j - i) / SR
        amp[i:j] = a * (.8 + .2 * np.sin(np.pi * np.clip(u / max(l, .01), 0, 1)))
        amp[i:i + int(.02 * SR)] *= .75
        if l > .4:
            dep[i:j] = np.clip((u - .15) / .3, 0, 1)
    ts, fs = zip(*P)
    base = gaussian_filter1d(np.interp(t, ts, np.log2(fs)), .024 * SR)
    amp, dep = gaussian_filter1d(amp, .03 * SR), gaussian_filter1d(dep, .04 * SR)
    f0, x = max(fs), np.zeros_like(t)
    for _ in range(4):
        v = np.sin(2 * np.pi * rng.uniform(4.9, 5.7) * t + rng.uniform(0, 6))
        ph = 2 * np.pi * np.cumsum(2 ** (base + rng.normal(0, 4) / 1200 + dep * .0085 * v)) / SR
        for k in range(1, 15):
            if f0 * k > 5200:
                break
            h = f0 * k
            g = 1 / k ** 1.25 * (1 + .6 * np.exp(-((h - 480) / 160) ** 2) + .4 * np.exp(-((h - 1100) / 350) ** 2)) / (1 + (h / 2600) ** 4)
            x += g * np.sin(k * ph + rng.uniform(0, 6))
    return x * amp * .11


def dhol(kind):
    """Big two-headed drum: 'B' boom, 'S' stick crack, 's' light stick."""
    t = T(.6)
    n = rng.standard_normal(len(t))
    if kind == 'B':
        ph = 2 * np.pi * np.cumsum(58 * (1 + 1.5 * np.exp(-t * 34))) / SR
        x = np.sin(ph) * np.exp(-t * 7.5) + .3 * np.sin(2.3 * ph) * np.exp(-t * 20) + bp(n, 900, 3500) * np.exp(-t * 190) * .7
        return np.tanh(x * 1.6) * .75
    x = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, a, d in [(415, .8, 26), (655, .6, 32), (1010, .4, 42)])
    x = x + bp(n, 1200, 5200) * np.exp(-t * 70) * .85
    return np.tanh(x) * (.5 if kind == 'S' else .24) * np.minimum(1, t / .0006)


def clap():
    """A small crowd clapping, not quite together."""
    x = np.zeros((2, int(.35 * SR)))
    for _ in range(11):
        i = int(abs(rng.normal(0, .009)) * SR)
        t = T(.3)
        q = bp(rng.standard_normal(len(t)), 800 + rng.uniform(0, 500), 3800) * np.exp(-t * rng.uniform(38, 60))
        p = rng.uniform(.1, .9)
        x[0, i:i + len(t)] += q[:x.shape[1] - i] * (1 - p)
        x[1, i:i + len(t)] += q[:x.shape[1] - i] * p
    return x * .2


def bassn(f, dur):
    t = T(dur)
    x = sum(np.sin(2 * np.pi * f * k * t) / k ** 1.25 * np.exp(-t * (1.6 + k * 1.1)) for k in range(1, 9))
    return np.tanh(x * 1.2) * np.minimum(1, t / .004) * np.minimum(1, (dur - t) / .04).clip(0) * .5


def crash(dur=2.6, rev=False):
    t = T(dur)
    x = bp(rng.standard_normal(len(t)), 3000, 9000) * np.exp(-t * 2.6) * .1
    return (x[::-1] if rev else x) * np.minimum(1, t / .002)


# the same stroke is used many times: make a few of each, then reuse them
POOL = {}


def pick(key, make, n=4):
    c = POOL.setdefault(key, [])
    if len(c) < n:
        c.append(make())
        return c[-1]
    return c[rng.integers(n)]


print('instruments')
drone, vee, flu, vio, pad, drum, low, shine = [Bus() for _ in range(8)]
two = lambda bus, x, t, g: [bus.d.__setitem__((c, slice(int(t * SR), int(t * SR) + x.shape[1])), bus.d[c, int(t * SR):int(t * SR) + x.shape[1]] + x[c] * g) for c in (0, 1)]

t, i = 0., 0
while t < END + .5:
    drone.add(pick(('t', i % 4), lambda: tanpura([hz(3, -1), hz(5, -1), hz(5, -1) * 1.0015, hz(0, -1)][i % 4], 4.), 1), t, .5 * min(1, .5 + t), [-.35, .3, -.15, .1][i % 4])
    t += BEAT * 2
    i += 1


def phrase(bus, voice, line, b, g, octv, pan, art=.93):
    """line: (degree, beats). None is a breath; art shortens notes so that quick ones stay crisp."""
    ph, s, st = [], 0., None
    for d, n in list(line) + [(None, 0)]:
        if d is None:
            if ph:
                bus.add(voice(ph, ph[-1][0] + ph[-1][1] + .12), st, g, pan)
            ph, st = [], None
        else:
            if st is None:
                st = bar(b) + s * BEAT
            ph.append((bar(b) + s * BEAT - st, n * BEAT * art, hz(d, octv), 1. if n >= .5 else .85))
        s += n


Vi = lambda line, b, g=.9, octv=0: phrase(vio, violins, line, b, g, octv, .12, .97)
Fl = lambda line, b, g=.8, octv=1: phrase(flu, flute, line, b, g, octv, .3, 1.)


def V(line, b, g=1., octv=0):
    """Veena: slides into notes, and shakes the long ones (gamaka)."""
    s = 0.
    for d, n in line:
        if d is not None:
            f, dn, up, L = hz(d, octv), hz(d - 1, octv), hz(d + 1, octv), n * BEAT
            p = [(0, f), (4, f)]
            if n >= 2:
                p = [(0, dn), (.07, dn), (.16, f), (.5, f)] + [(.5 + .1 * k, f * (up / f) ** (.5 if k % 2 else 0)) for k in range(1, 6)] + [(1.1, f), (5, f)]
            elif n >= 1:
                p = [(0, dn), (.03, dn), (.1, f), (4, f)]
            vee.add(veena(p, min(L + .9, 3.4), .9, 1.05), bar(b, s) + rng.normal(0, .003), g, -.22)
        s += n


# ---------- the tune (original): a song's refrain and verse, two bars to a line ----------
P1 = [(2, 1.5), (3, .5), (4, 1), (3, 1), (5, 2), (4, 1), (3, 1), (2, 1), (3, .5), (2, .5), (1, 1), (0, 1), (1, 1), (2, 3)]
P2 = [(2, 1.5), (3, .5), (4, 1), (3, 1), (5, 2), (6, 1), (5, 1), (4, 1), (5, .5), (4, .5), (3, 1), (2, 1), (1, .5), (2, .5), (0, 3)]
C1 = [(5, 1.5), (6, .5), (7, 1), (6, 1), (5, 1), (6, .5), (5, .5), (4, 2), (3, .5), (4, .5), (5, 1), (6, 1), (5, 1), (4, .5), (5, .5), (3, 3)]
C2 = [(7, 1.5), (8, .5), (7, 1), (6, 1), (7, 1), (6, .5), (5, .5), (6, 2), (5, 1), (6, .5), (5, .5), (4, 1), (3, 1), (4, .5), (6, .5), (5, 3)]
# the flute's answers, in the long notes at the end of each line
R1 = [(None, 13.5), (3, .5), (4, .5), (5, .5), (4, .5), (3, .5)]
R2 = [(None, 13.5), (2, .5), (3, .5), (4, .5), (5, 1)]

# opening: temple bell, a sweep across the veena, and the flute's call
shine.add(bell(293.66, 6), .02, 1.), shine.add(bell(g=.8), .02, .6)
drum.add(dhol('B'), .02, .9)
for k, d in enumerate([0, 2, 3, 5, 7, 8, 10]):
    vee.add(veena([(0, hz(d)), (4, hz(d))], 2.4, 1.), .06 + k * .075, .75, -.3 + k * .1)
phrase(flu, flute, [(None, .4), (7, .75), (6, .25), (5, .5), (4, .5), (5, 1.6)], -.55, .9, 1, .2, 1.)
for k in range(8):
    drum.add(m_right('nam' if k % 2 else 'din'), T0 - (8 - k) * BEAT / 4, .3 + .07 * k, .25)


def song(line, b, lead, answer=None):
    """lead: v = veena and violins together, f = flute in front with the veena, a = all."""
    if lead == 'f':
        Fl(line, b, 1.), V(line, b, .7), Vi(line, b, .3)
    else:
        V(line, b, 1.), Vi(line, b, .85)
        if lead == 'a':
            Fl(line, b, .55)
    if answer:
        Fl(answer, b, .75)


song(P1, 0, 'v', R1), song(P2, 2, 'v', R2)
song(C1, 4, 'a'), song(C2, 6, 'a')                                # sunrise
# gate and doors: question and answer, then climbing to the open doors
Q = [(5, 1), (6, .5), (5, .5), (4, 1), (3, 1)]
V(Q, 8, 1.1), Vi(Q, 8, .9), Fl([(None, 4), (7, 1), (8, .5), (7, .5), (6, 1), (5, 1)], 8, 1.)
UP = [(3, .5), (4, .5), (5, 1), (4, .5), (5, .5), (6, 1), (5, .5), (6, .5), (7, 1), (6, .5), (7, .5), (8, 1)]
V(UP, 9, 1.1), Vi(UP, 9, 1.), Fl(UP, 9, .5)
TOP = [(7, .5), (6, .5), (5, .5), (6, .5), (7, .5), (6, .5), (7, .5), (8, .5), (10, 4)]
V(TOP, 10, 1.1), Vi(TOP, 10, 1.), Fl(TOP, 10, .5, 0)
# the card: refrain, a gentle verse on the flute while guests read, refrain
song(P1, 11, 'a'), song(P2, 13, 'a')
song(C1, 15, 'f'), song(C2, 17, 'f')
song(P1, 19, 'v', R1), song(P2, 21, 'a')

# ---------- harmony, bass, plucks ----------
print('strings')
arp = {'S': [0, 3, 5, 3, 7, 5, 3, 5], 'D': [0, 4, 5, 4, 7, 5, 4, 5], 'P': [1, 3, 6, 3, 8, 6, 3, 6]}
chords = {'S': [0, 2, 3, 5], 'D': [0, 2, 4], 'P': [1, 3, 6]}
root = {'S': 0, 'D': 4, 'P': 3}
refrain, close, verse, rise = ['SD', 'SP'], ['SD', 'PS'], ['SD', 'SP'], ['SP', 'DS']
plan = refrain + close + verse + rise + ['DS', 'SP', 'PS'] + refrain + close + verse + rise + refrain + close
BARS = len(plan)
calm = range(15, 19)
for b, pl in enumerate(plan):
    for h, c in enumerate(pl):
        o = h * 4
        for k in range(16):
            f = hz(arp[c][k % 8], 1)
            shine.add(pick(('p', round(f)), lambda: veena([(0, f), (1, f)], .6, 1., 3.), 2), bar(b, o + k * .25), (.30 if k % 4 == 0 else .18) * (.7 if b in calm else 1), .55 * (-1) ** k)
        for q, n in ((0, .7), (.75, .3), (1.5, .5), (2, .7), (2.75, .3), (3.5, .45)):
            f = hz(root[c], -1)
            low.add(pick(('b', round(f), n), lambda: bassn(f if f < 100 else f / 2, n * BEAT + .05), 1), bar(b, o + q), .9 if q in (0, 2) else .65)
        x = pick(('s', c), lambda: strings([hz(d, 0) for d in chords[c]], 4 * BEAT + .9, .35, .8, 1500), 2)
        two(pad, np.stack([q[:N - int(bar(b, o) * SR)] for q in x]), bar(b, o), .9 if b not in calm else .7)

# ---------- the drums ----------
print('drums')
S = {'B': (lambda: dhol('B'), 1., -.05), 'S': (lambda: dhol('S'), .85, .12), 's': (lambda: dhol('s'), .8, .18),
     'T': (m_left, .8, -.3), 'D': (lambda: m_right('din'), .8, .35), 'N': (lambda: m_right('nam'), .8, .35), 'k': (lambda: m_right('ta'), .5, .3)}


def drums(pat, b, g=1., at=0., step=.25):
    tm = at
    for tok in pat.split():
        for q in tok.strip('.'):
            fn, v, p = S[q]
            drum.add(pick(('d', q), fn, 5), bar(b, tm) + rng.normal(0, .002), g * v * rng.uniform(.9, 1.06), p)
        tm += step


G1 = 'BT . sk N S . Bk s BT . Bk N S k sN k '
G2 = 'BT . sk N S . Bk s BT Bk . BN S sk SN Sk '
FILL = 'BT S s S B S s S BT S S S BS S S S '
LITE = 'BT . k N D . Tk k T . Tk N D k N k '
for b in range(BARS):
    if b == 8:                                                    # stops that answer the call
        drums('BS . . BS BS . . . BS . . BS BS . sk sk ' * 2, b, 1.05)
    elif b == 9:
        drums(G1 + FILL, b, 1.05)
    elif b == 10:                                                 # tihai: three times, and the doors stand open
        for r in range(3):
            drums('BS s S BS s S BS .', b, 1. + .07 * r, r * 8 / 3, 1 / 3)
    elif b in calm:
        drums(LITE + (LITE if b < 18 else FILL), b, .85)
    else:
        drums(G1 + (FILL if b in (3, 7, 14, 22) else G2), b, 1.)
    if b not in (8, 10):
        for q in range(8):
            shine.add(pick(('m', q % 2), lambda: manjira(q % 2 == 0), 2), bar(b, q + (.5 if q % 2 else 0)), .4, .4)
        if b >= 2:
            for q in (1, 3, 5, 7):
                two(drum, pick('clap', clap, 4), bar(b, q), .38 if b not in calm else .2)
for b in (0, 4, 8, 11, 15, 19):
    shine.add(crash(), bar(b), .9, -.2)
for b in (4, 11, 19):
    shine.add(crash(1.7, True), bar(b) - 1.7, .7)
shine.add(bell(g=1.), LOOP, .8)
# home: one last strike on Sa
for f, g in ((5, 1.), (0, .8)):
    vee.add(veena([(0, hz(f)), (3, hz(f))], 3., 1.2), END, g)
Vi([(5, 2.5)], BARS, .8), Fl([(5, 2.5)], BARS, .6)
drum.add(dhol('B'), END, 1.2), drum.add(dhol('S'), END, .9), shine.add(crash(), END, .9), shine.add(bell(293.66), END, .7)

# ---------- hall and mix ----------
print('mix')
L = int(2.1 * SR)
tt = np.arange(L) / SR
ir = np.stack([hp(lp(rng.standard_normal(L), 6000, 1) * np.exp(-tt * 3.2) * np.minimum(1, tt / .01), 220) for _ in range(2)])
ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
lev = lambda b: b.d / (np.sqrt((b.d[:, int(20 * SR):int(55 * SR)] ** 2).mean()) + 1e-9)
mix = {'drone': (drone, .13, .2), 'vee': (vee, .86, .24), 'flu': (flu, .62, .42), 'vio': (vio, .62, .36), 'pad': (pad, .30, .35),
       'drum': (drum, .84, .10), 'low': (low, .46, .0), 'shine': (shine, .24, .3)}
dry, wet = np.zeros((2, N)), np.zeros((2, N))
for n, (b, g, s) in mix.items():
    x = lev(b) * g
    if len(sys.argv) > 2:
        np.save(f'{sys.argv[2]}/{n}.npy', x.mean(0)[::2].astype('f4'))
    dry += x
    wet += x * s
wet = np.stack([fftconvolve(wet[c], ir[c])[:N] for c in (0, 1)])
out = np.stack([lp(hp(q, 35), 11000, 1) for q in dry + wet * .8])
out /= np.sqrt((out[:, int(41 * SR):int(75 * SR)] ** 2).mean()) / .19
out = np.tanh(out * 1.15) * .9
t = np.arange(N) / SR
out *= np.minimum(1, t / .004) * np.clip((END + 3.8 - t) / 2.6, 0, 1)
import wave
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2), w.setsampwidth(2), w.setframerate(SR)
    w.writeframes((np.clip(out.T, -1, 1) * 32767).astype('<i2').tobytes())
print('seconds', N / SR, 'peak', abs(out).max())
for a in range(0, int(END), 7):
    q = out[:, a * SR:(a + 7) * SR]
    print(a, round(20 * np.log10(np.sqrt((q ** 2).mean())), 1), 'dB')
