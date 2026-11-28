"""Original trailer score, synthesized with numpy. Writes out/score.wav (44.1 kHz stereo).
Movements follow timeline.py: clock + drone, solo waltz, distant whistle, dark echoes,
driving waltz under the feature cuts, a breath, then whistle + full theme for the title."""
import numpy as np, wave, os
import timeline as T

SR = 44100
N = int(T.TOTAL * SR) + SR
rng = np.random.default_rng(7)
mus = np.zeros((N, 2), np.float32)      # music bus (light reverb)
sfx = np.zeros((N, 2), np.float32)      # sound design (more reverb)
far = np.zeros((N, 2), np.float32)      # distant sounds (mostly reverb)
dry = np.zeros((N, 2), np.float32)      # no reverb

mtof = lambda m: 440.0 * 2 ** ((m - 69) / 12)

def add(bus, t, sig, pan=0.0, gain=1.0):
    i = int(t * SR)
    if i >= N: return
    sig = sig[: N - i] * gain
    l = np.cos((pan + 1) * np.pi / 4); r = np.sin((pan + 1) * np.pi / 4)
    bus[i:i + len(sig), 0] += sig * l * 1.414
    bus[i:i + len(sig), 1] += sig * r * 1.414

def env(n, a, d, sustain=None):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4))
    if sustain is None:
        e *= np.exp(-t / d)
    else:
        rel = max(1, int(d * SR)); e[-rel:] *= np.linspace(1, 0, rel)
    return e

def lowpass(x, fc):
    a = np.exp(-2 * np.pi * fc / SR)
    y = np.empty_like(x); acc = 0.0
    # vectorized one-pole via lfilter-like recursion in chunks
    for i in range(len(x)):
        acc = (1 - a) * x[i] + a * acc; y[i] = acc
    return y

def fft_filter(x, bands):
    """Multiply the spectrum by a sum of gaussian bumps [(center Hz, width Hz, gain)]."""
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    H = np.zeros_like(f)
    for c, w, g in bands: H += g * np.exp(-0.5 * ((f - c) / w) ** 2)
    return np.fft.irfft(X * H, len(x)).astype(np.float32)

def lp_fft(x, fc, order=2):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X / (1 + (f / fc) ** (2 * order)) ** 0.5, len(x)).astype(np.float32)

# ---------------- instruments
def piano(m, dur=2.5, vel=0.5):
    n = int((dur + 0.5) * SR); t = np.arange(n) / SR; f = mtof(m)
    s = np.zeros(n)
    for k, a in [(1, 1), (2, .45), (3, .2), (4, .12), (5, .06)]:
        s += a * np.sin(2 * np.pi * f * k * (1 + 0.0004 * k * k) * t) * np.exp(-t * (0.9 + 0.7 * k) / max(dur, .3))
    s *= np.minimum(1, t / 0.004)
    return (s * vel * 0.3).astype(np.float32)

def musicbox(m, vel=0.5, dur=2.4, detune=0.0):
    n = int(dur * SR); t = np.arange(n) / SR; f = mtof(m) * (1 + detune * np.sin(2 * np.pi * 0.7 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) + 0.25 * np.sin(2.0 * ph) + 0.08 * np.sin(4.2 * ph)
    return (s * np.exp(-t * 2.2) * np.minimum(1, t / .002) * vel * 0.25).astype(np.float32)

def strings(ms, dur, vel=0.5, attack=0.8, release=1.2, bright=1800):
    n = int((dur + release) * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for m in ms:
        for det in (-0.07, -0.025, 0.02, 0.06):
            f = mtof(m) * 2 ** (det / 12) * (1 + 0.004 * np.sin(2 * np.pi * 5.1 * t + rng.random() * 6))
            ph = 2 * np.pi * np.cumsum(f) / SR + rng.random() * 6
            s += 2 * (ph / (2 * np.pi) % 1) - 1           # saw
    s = lp_fft(s, bright, 2)
    e = np.minimum(1, t / attack); rel = int(release * SR); e[-rel:] *= np.linspace(1, 0, rel) ** 1.5
    return (s * e * vel * 0.06 / max(1, len(ms)) ** 0.5).astype(np.float32)

def pizz(m, vel=0.5):
    n = int(0.6 * SR); t = np.arange(n) / SR; f = mtof(m)
    ph = 2 * np.pi * f * t
    s = (np.sin(ph) + .5 * np.sin(2 * ph) + .25 * np.sin(3 * ph)) * np.exp(-t * 9)
    return (s * np.minimum(1, t / .002) * vel * 0.22).astype(np.float32)

def boom(vel=1.0, f0=95, f1=42, dur=1.8):
    n = int(dur * SR); t = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-t * 9); ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-t * 2.6) + lp_fft(rng.standard_normal(n), 300) * np.exp(-t * 18) * 0.5
    return (s * vel * 0.9).astype(np.float32)

def crash(vel=0.6, dur=3.0):
    n = int(dur * SR); t = np.arange(n) / SR
    s = fft_filter(rng.standard_normal(n), [(6000, 3000, 1), (9000, 2500, .6)]) * np.exp(-t * 1.6)
    return (s * vel * 0.35).astype(np.float32)

def tick(hi=True, vel=0.5):
    n = int(0.04 * SR); t = np.arange(n) / SR
    s = fft_filter(rng.standard_normal(n), [(3200 if hi else 2300, 500, 1)]) * np.exp(-t * 220)
    s += np.sin(2 * np.pi * (1900 if hi else 1500) * t) * np.exp(-t * 300) * 0.6
    return (s * vel * 0.5).astype(np.float32)

def whoosh(dur=1.2, vel=0.6, rise=True):
    n = int(dur * SR); t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    # time-varying brightness: crossfade a dark and a bright copy
    dark = lp_fft(noise, 500); bright = fft_filter(noise, [(3500, 2000, 1)])
    x = t / dur if rise else 1 - t / dur
    s = dark * (1 - x) + bright * x
    e = (x ** 2.2) if rise else (1 - t / dur) ** 2
    return (s * e * vel * 0.5).astype(np.float32)

def whistle(dur=2.2, vel=0.6):
    n = int(dur * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for f in (440, 554.4, 659.3):            # A major triad, like a steam chime
        fr = f * (0.97 + 0.03 * np.minimum(1, t / 0.18)) * (1 + 0.003 * np.sin(2 * np.pi * 5.5 * t))
        ph = 2 * np.pi * np.cumsum(fr) / SR
        s += np.sign(np.sin(ph)) * 0.4 + 2 * (ph / (2 * np.pi) % 1) - 1
    s += lp_fft(rng.standard_normal(n), 4000) * 0.6   # steam hiss
    s = fft_filter(s, [(900, 250, 1), (1800, 350, .45), (2700, 400, .2)])
    e = np.minimum(1, t / 0.12) * np.minimum(1, (dur - t) / 0.45)
    return (s * e * vel * 0.12).astype(np.float32)

def drone(ms, dur, vel=0.4):
    n = int(dur * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for m in ms:
        f = mtof(m); s += np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2.003 * t)
    s += lp_fft(rng.standard_normal(n), 180) * 2.0
    e = np.minimum(1, t / 2.0) * np.minimum(1, (dur - t) / 1.5)
    return (s * e * vel * 0.08).astype(np.float32)

# ---------------- the theme (F major waltz): (midi, beat, beats)
THEME = [
    [(72, 0, 2), (69, 2, 1)], [(74, 0, 1.5), (72, 1.5, .5), (69, 2, 1)], [(70, 0, 2), (74, 2, 1)], [(72, 0, 1), (76, 1, 1), (67, 2, 1)],
    [(77, 0, 2), (76, 2, 1)], [(74, 0, 1), (72, 1, 1), (69, 2, 1)], [(70, 0, 1), (74, 1, 1), (67, 2, 1)], [(72, 0, 1.5), (64, 1.5, .5), (65, 2, 1)],
]
CHORDS = [(41, [65, 69, 72]), (38, [62, 65, 69]), (46, [62, 65, 70]), (36, [64, 67, 70]),
          (41, [65, 69, 72]), (38, [62, 65, 69]), (43, [62, 67, 70]), (36, [64, 67, 70])]

def waltz_bar(t, beat, bar, vel=0.5, melody=True, mb=False, octave=0):
    bass, ch = CHORDS[bar % 8]
    add(mus, t, piano(bass, 2.4, vel * 1.1), -0.2)
    for b in (1, 2):
        for k, m in enumerate(ch): add(mus, t + b * beat + k * 0.01, piano(m - 12, 1.2, vel * 0.35), 0.2)
    if melody:
        for m, b, d in THEME[bar % 8]:
            if mb: add(mus, t + b * beat, musicbox(m + 12 + octave, vel * 1.1), 0.15)
            else: add(mus, t + b * beat, piano(m + octave, max(1.0, d * beat * 1.4), vel * 0.85), 0.05)

# ================= 1. cold open: clock + drone
for i, s in enumerate(np.arange(0.4, T.TOWER[0] + 0.01, 1.0)):
    add(dry, s, tick(i % 2 == 0, 0.55), -0.3 if i % 2 else 0.3)
add(mus, 0.0, drone([38, 45], T.HALL[1] + 0.5, 0.5))

# ================= 2. solo waltz over the exterior and the hall (66 BPM)
b66 = 60 / 66
t = T.TOWER[0]
bar = 0
while t < T.HALL[1] - 0.3:
    waltz_bar(t, b66, bar, vel=0.42 + 0.03 * bar, melody=True, mb=(bar < 2))
    t += 3 * b66; bar += 1
add(mus, T.TOWER[0] + 3.5, strings([53, 57, 60], T.HALL[1] - T.TOWER[0] - 3.5, 0.35, attack=3), 0)
add(far, T.NEVER[0] + 0.25, whistle(1.8, 0.55), 0.4)
add(sfx, T.NEVER[0] - 0.2, crash(0.15, 2.5))

# ================= 3. echoes: dark, minor, heartbeat (60 BPM)
b60 = 1.0
dm = [(50, [62, 65, 69]), (43, [62, 67, 70]), (45, [61, 64, 69]), (50, [62, 65, 69]), (46, [62, 65, 70]), (45, [61, 64, 69])]
mel = [[(69, 0, 2), (65, 2, 1)], [(70, 0, 2), (67, 2, 1)], [(73, 0, 2), (69, 2, 1)], [(74, 0, 2), (69, 2, 1)], [(70, 0, 1), (69, 1, 1), (67, 2, 1)], [(64, 0, 2), (61, 2, 1)]]
t = T.GHOST[0]
for k in range(6):
    bass, ch = dm[k]
    add(mus, t, strings([bass, bass + 12] + ch, 3 * b60, 0.42, attack=1.2, release=1.0, bright=1200), 0)
    for m, b, d in mel[k]: add(mus, t + b * b60, musicbox(m + 12, 0.45, 2.6, detune=0.004), 0.25)
    add(dry, t, boom(0.35, 70, 38, 1.2)); add(dry, t + 0.28, boom(0.22, 70, 38, 1.0))
    t += 3 * b60
add(sfx, T.FEAT_START - 2.0, whoosh(2.0, 0.7, True))

# ================= 4. driving waltz under the features (105 BPM, 3/4)
B = T.BEAT
t = T.FEAT_START; bar = 0
while t < T.FEAT_END - 0.05:
    bass, ch = CHORDS[bar % 8]
    late = bar >= 8
    add(dry, t, boom(0.55 if late else 0.45, 90, 41, 1.0))
    for b in range(3):
        add(dry, t + b * B, tick(b == 0, 0.35), 0.4)
        for k, m in enumerate(ch): add(mus, t + b * B + k * 0.04, pizz(m - 12 + (12 if b == 2 else 0), 0.5), -0.3 + 0.3 * k)
    add(mus, t, pizz(bass, 0.9), -0.1)
    add(mus, t, strings([bass + 12] + ch, 3 * B, 0.5 if late else 0.38, attack=0.15, release=0.4, bright=2600 if late else 1800), 0)
    for m, b, d in THEME[bar % 8]:
        add(mus, t + b * B, strings([m + (12 if late else 0)], d * B, 0.75, attack=0.05, release=0.35, bright=3500), 0.1)
        add(mus, t + b * B, piano(m + 12, 1.2, 0.35), 0.2)
    t += 3 * B; bar += 1
# a hit on every feature cut, a whoosh before it
for name, a, b, h, s in T.FEATS[1:]:
    add(sfx, a - 0.55, whoosh(0.55, 0.45)); add(dry, a, boom(0.6, 110, 45, 1.4))
for name, a, b, y in T.ERA_T:
    add(dry, a, boom(0.75, 120, 40, 1.4)); add(sfx, a, crash(0.18, 1.2))
add(dry, T.END_T[1], boom(0.8, 110, 40, 2.0)); add(sfx, T.END_T[1], crash(0.3, 3))
add(sfx, T.FEAT_END - 2.2, whoosh(2.2, 0.8, True))

# ================= 5. breath, then the title
add(mus, T.BREATH[0], drone([41, 48], 3.0, 0.35))
add(dry, T.TITLE[0], boom(1.0, 120, 36, 3.5)); add(sfx, T.TITLE[0], crash(0.45, 5))
add(sfx, T.TITLE[0] + 0.05, whistle(2.6, 0.75), -0.1)
t = T.TITLE[0] + 1.8; bar = 0
for k in range(4):
    bars = [0, 2, 3, 4][k]
    waltz_bar(t, b66, bars, vel=0.5, melody=True)
    bass, ch = CHORDS[bars]
    add(mus, t, strings([bass + 12] + ch + [ch[0] + 12], 3 * b66, 0.55, attack=0.6, release=1.5, bright=2400), 0)
    t += 3 * b66
add(mus, t, strings([53, 57, 60, 65, 69, 72], 4.5, 0.5, attack=0.3, release=3.0, bright=2000), 0)
add(mus, t, piano(41, 5, 0.6)); add(mus, t + 0.02, piano(65, 5, 0.4))
add(mus, t + 0.9, musicbox(89, 0.55, 4.0), 0.3)

# ---------------- reverb and mix
def ir(sec, decay):
    n = int(sec * SR); t = np.arange(n) / SR
    out = np.stack([rng.standard_normal(n), rng.standard_normal(n)], 1) * np.exp(-t * decay)[:, None]
    out[:, 0] = lp_fft(out[:, 0], 6000); out[:, 1] = lp_fft(out[:, 1], 6000)
    return out / np.sqrt((out ** 2).sum(0))

def conv(x, h):
    L = len(x) + len(h); nfft = 1 << (L - 1).bit_length()
    return np.stack([np.fft.irfft(np.fft.rfft(x[:, c], nfft) * np.fft.rfft(h[:, c], nfft), nfft)[:len(x)] for c in range(2)], 1)

hall = ir(3.2, 1.9)
mix = mus * 0.9 + conv(mus, hall) * 0.32 + sfx * 0.8 + conv(sfx, hall) * 0.45 + far * 0.15 + conv(far, hall) * 0.9 + dry
mix = mix[: int(T.TOTAL * SR)]
fade = int(2.5 * SR); mix[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 2
mix /= np.max(np.abs(mix)) + 1e-9
mix = np.tanh(mix * 1.6) / np.tanh(1.6) * 0.89
os.makedirs('out', exist_ok=True)
with wave.open('out/score.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(mix, -1, 1) * 32767).astype('<i2').tobytes())
print('wrote out/score.wav', round(len(mix) / SR, 2), 's')
