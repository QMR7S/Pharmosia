"""Original soundtrack for the Pharmosia promo (34 s), synthesized from scratch with numpy.

Cinematic-tech feel: warm pad (Am-F-C-G), sub bass, soft kick/hat groove, plucked arpeggio,
whooshes on every scene transition and impacts on the logo hits. Timings match promo.html.
Writes soundtrack_raw.wav; ffmpeg then adds reverb + loudness normalisation -> soundtrack.wav.
"""
import subprocess, wave
import numpy as np

SR = 44100
DUR = 34.0
N = int(SR * DUR)
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(3)

BPM = 120; BEAT = 60 / BPM; GRID0 = 4.6          # groove locked to scene B start
CUTS = [4.15, 8.15, 18.35, 23.35, 27.75]           # transition beams in promo.html
BAR = 4 * BEAT
CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]  # Am F C G (MIDI)

def hz(m): return 440 * 2 ** ((m - 69) / 12)
def idx(t): return int(max(0, min(N, round(t * SR))))
def add(t, sig, pan=0.0, gain=1.0):
    i = idx(t); j = min(N, i + len(sig)); sig = sig[: j - i] * gain
    L[i:j] += sig * np.sqrt((1 - pan) / 2) * 1.41; R[i:j] += sig * np.sqrt((1 + pan) / 2) * 1.41

def onepole(x, a):
    y = np.empty_like(x); acc = 0.0
    for k in range(len(x)):
        acc += a[k] * (x[k] - acc) if hasattr(a, '__len__') else a * (x[k] - acc); y[k] = acc
    return y

def chord_at(t): return CHORDS[int(max(0, t - 0.0) // BAR) % 4]

# ---- pad: detuned additive saws, chord per bar, crossfaded ----
def pad_note(f, d, bright=6):
    t = np.arange(int(d * SR)) / SR; out = np.zeros_like(t)
    for det in (-0.12, 0.0, 0.11):
        ff = f * 2 ** (det / 12)
        for h in range(1, bright + 1):
            out += np.sin(2 * np.pi * ff * h * t + rng.uniform(0, 6.28)) / (h ** 1.3)
    env = np.minimum(1, t / 0.9) * np.minimum(1, (d - t) / 0.9)
    return out * env
bar_t = 0.0
while bar_t < DUR:
    d = min(BAR + 1.0, DUR - bar_t)
    for k, m in enumerate(chord_at(bar_t + 0.01)):
        gain = 0.030 if bar_t < 28 else 0.036
        add(bar_t, pad_note(hz(m), d), pan=(k - 1) * 0.5, gain=gain)
    bar_t += BAR

# ---- sub bass (from 4.6 s), root of each bar, pulses on beats ----
t = GRID0
while t < 32.4:
    if 27.75 <= t < 28.3: t += BEAT; continue
    root = chord_at(t)[0] - 24
    n = np.arange(int(BEAT * SR)) / SR
    sig = np.sin(2 * np.pi * hz(root) * n) + 0.25 * np.sin(4 * np.pi * hz(root) * n)
    sig *= np.exp(-n * 3.0) * np.minimum(1, n / 0.01)
    add(t, sig, gain=0.16)
    t += BEAT

# ---- kick + hat groove ----
def kick():
    n = np.arange(int(0.45 * SR)) / SR
    f = 45 + 110 * np.exp(-n * 28)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-n * 7)
def hat(dec=40):
    n = np.arange(int(0.12 * SR)) / SR
    x = rng.standard_normal(len(n)); x = x - onepole(x, 0.35)   # crude high-pass
    return x * np.exp(-n * dec)
k = 0; t = GRID0
while t < 32.0:
    final = t >= 28.3
    if not (27.75 <= t < 28.3):
        if not final or k % 2 == 0: add(t, kick(), gain=0.42 if t > 8.6 else 0.30)
        if t > 8.6: add(t + BEAT / 2, hat(), pan=0.3, gain=0.07)
        if t > 8.6 and k % 2 == 1: add(t + BEAT / 4 * 3, hat(70), pan=-0.3, gain=0.035)
    t += BEAT; k += 1

# ---- plucked arpeggio (scene C-E) ----
def pluck(f, d=0.35):
    n = np.arange(int(d * SR)) / SR
    s = np.sin(2 * np.pi * f * n) + 0.35 * np.sin(4 * np.pi * f * n) + 0.12 * np.sin(6 * np.pi * f * n)
    return s * np.exp(-n * 9) * np.minimum(1, n / 0.003)
step = BEAT / 2; t = 8.6; k = 0
while t < 27.6:
    c = chord_at(t); pat = [c[0] + 12, c[1] + 12, c[2] + 12, c[1] + 24]
    add(t, pluck(hz(pat[k % 4])), pan=0.45 if k % 2 else -0.45, gain=0.06 if t < 18.8 else 0.075)
    t += step; k += 1

# ---- whooshes on transitions ----
def whoosh(d=1.1, up=True):
    n = np.arange(int(d * SR)) / SR; x = rng.standard_normal(len(n))
    cut = 0.03 + 0.35 * (n / d if up else 1 - n / d) ** 2
    y = onepole(x, cut); y = y - onepole(y, 0.02)
    env = np.sin(np.pi * n / d) ** 2
    return y * env / (np.abs(y).max() + 1e-9)
for c in CUTS:
    add(c, whoosh(), pan=-0.6, gain=0.20); add(c + 0.05, whoosh(), pan=0.6, gain=0.20)

# ---- impacts (logo hits) and riser into the CTA ----
def impact():
    n = np.arange(int(2.5 * SR)) / SR
    boom = np.sin(2 * np.pi * np.cumsum(38 + 60 * np.exp(-n * 12)) / SR) * np.exp(-n * 2.2)
    noise = onepole(rng.standard_normal(len(n)), 0.08) * np.exp(-n * 5) * 0.6
    return boom + noise
add(0.45, impact(), gain=0.55)
add(28.3, impact(), gain=0.65)
add(26.0, whoosh(1.75, up=True), gain=0.16)
# shimmer bell on the tagline + CTA button
def bell(f):
    n = np.arange(int(2.2 * SR)) / SR
    return sum(np.sin(2 * np.pi * f * r * n) * a for r, a in ((1, 1), (2.76, .4), (5.4, .2))) * np.exp(-n * 2.6)
for tt, m in ((2.9, 76), (3.05, 81), (29.7, 76), (29.85, 81), (30.0, 84)):
    add(tt, bell(hz(m)), pan=0.2, gain=0.05)

# ---- master: fade in/out, normalise, write ----
fade = np.ones(N); fi = idx(0.3); fo = idx(2.4)
fade[:fi] = np.linspace(0, 1, fi); fade[-fo:] = np.linspace(1, 0, fo) ** 1.5
mix = np.stack([L, R], 1) * fade[:, None]
mix = np.tanh(mix / np.abs(mix).max() * 1.2) * 0.85
with wave.open('soundtrack_raw.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', 'soundtrack_raw.wav', '-af',
                'aecho=0.8:0.6:60|130:0.25|0.15,loudnorm=I=-15:TP=-1.5:LRA=9', '-ar', '44100', 'soundtrack.wav'], check=True)
print('soundtrack.wav written')
