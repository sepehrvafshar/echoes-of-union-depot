"""Assemble the trailer: captured frames + titles + grade + grain, piped to ffmpeg with the score.
Usage: python3 edit.py [--preview]   (--preview renders every 10th second's frame to out/review/)"""
import os, sys, math, subprocess, glob
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance, ImageOps
import timeline as T

W, H, FPS = 1920, 1080, T.FPS
SHOTS = 'out/shots'
FF = '/Users/sep/Library/Application Scripts/com.lowtechguys.Clop/bin/arm64/ffmpeg'
PAL = '/System/Library/Fonts/Supplemental/Palatino.ttc'
AVN = '/System/Library/Fonts/Avenir Next.ttc'
CREAM, DIM, BRASS, INK = (243, 232, 212), (203, 191, 169), (209, 169, 84), (16, 12, 10)
BAR = 138  # 2.39:1 letterbox

_fonts = {}
def font(path, size, idx):
    k = (path, size, idx)
    if k not in _fonts: _fonts[k] = ImageFont.truetype(path, size, index=idx)
    return _fonts[k]
F_HEAD = lambda s: font(PAL, s, 2)
F_TITLE = lambda s: font(PAL, s, 3)
F_SERIF = lambda s: font(PAL, s, 0)
F_ITAL = lambda s: font(PAL, s, 1)
F_SANS = lambda s: font(AVN, s, 5)
F_SANSB = lambda s: font(AVN, s, 2)

clamp = lambda x, a=0.0, b=1.0: max(a, min(b, x))
def ramp(t, a, b): return clamp((t - a) / max(1e-6, b - a))
def smooth(x): x = clamp(x); return x * x * (3 - 2 * x)

# ---------------- frames
_cache = {}
def frames_of(name):
    if name not in _cache: _cache[name] = sorted(glob.glob(f'{SHOTS}/{name}/*.jpg'))
    return _cache[name]
def shot_frame(name, local_t, speed=1.0):
    fs = frames_of(name)
    i = int(round(local_t * FPS * speed)); i = max(0, min(len(fs) - 1, i))
    return Image.open(fs[i]).convert('RGB')

# ---------------- look
yy, xx = np.mgrid[0:H, 0:W]
VIG = (1 - 0.55 * (((xx - W / 2) / (W * 0.62)) ** 2 + ((yy - H / 2) / (H * 0.62)) ** 2)).clip(0.35, 1).astype(np.float32)[..., None]
rng = np.random.default_rng(3)
GRAIN = [(rng.standard_normal((H // 2, W // 2)) * 255).astype(np.float32) for _ in range(6)]

def finish(img, t, grain=0.035, vignette=1.0, warm=0.0):
    a = np.asarray(img, np.float32)
    if warm:
        a = a * np.array([1 + 0.06 * warm, 1 + 0.01 * warm, 1 - 0.07 * warm], np.float32)
    a = a * (1 - vignette + vignette * VIG)
    g = GRAIN[int(t * FPS) % len(GRAIN)]
    g = np.repeat(np.repeat(g, 2, 0), 2, 1)[..., None]
    a = a + g * grain
    return np.clip(a, 0, 255).astype(np.uint8)

def letterbox(img, amt):
    if amt <= 0: return img
    d = ImageDraw.Draw(img); h = int(BAR * smooth(amt))
    d.rectangle([0, 0, W, h], fill=(0, 0, 0)); d.rectangle([0, H - h, W, H], fill=(0, 0, 0))
    return img

def fade(img, k, color=(0, 0, 0)):
    if k >= 1: return img
    return Image.blend(Image.new('RGB', img.size, color), img, clamp(k))

def flash(img, k, color=(255, 236, 200)):
    if k <= 0: return img
    return Image.blend(img, Image.new('RGB', img.size, color), clamp(k) * 0.55)

# ---------------- text
def text_layer(txt, f, fill, spacing=0, shadow=True, glow=None):
    tmp = ImageDraw.Draw(Image.new('L', (1, 1)))
    width = sum(tmp.textlength(c, font=f) + spacing for c in txt) - spacing if spacing else tmp.textlength(txt, font=f)
    asc, desc = f.getmetrics()
    pad = 40
    im = Image.new('RGBA', (int(width) + pad * 2, asc + desc + pad * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    def draw(dd, col):
        x = pad
        if spacing:
            for c in txt: dd.text((x, pad), c, font=f, fill=col); x += dd.textlength(c, font=f) + spacing
        else: dd.text((pad, pad), txt, font=f, fill=col)
    if shadow or glow:
        sh = Image.new('RGBA', im.size, (0, 0, 0, 0)); draw(ImageDraw.Draw(sh), (0, 0, 0, 200) if not glow else glow)
        sh = sh.filter(ImageFilter.GaussianBlur(10 if glow else 6))
        im = Image.alpha_composite(im, sh)
        if glow: im = Image.alpha_composite(im, sh)
    draw(ImageDraw.Draw(im), fill + (255,))
    return im, pad

_tl = {}
def TL(key, *a, **k):
    if key not in _tl: _tl[key] = text_layer(*a, **k)
    return _tl[key]

def put(img, layer, x, y, alpha=1.0, anchor='l', dy=0):
    im, pad = layer
    if alpha <= 0: return
    if alpha < 1:
        im = im.copy(); im.putalpha(im.getchannel('A').point(lambda p: int(p * alpha)))
    w = im.width - 2 * pad
    ox = {'l': x, 'c': x - w / 2, 'r': x - w}[anchor]
    img.paste(im, (int(ox - pad), int(y - pad + dy)), im)

def appear(t, a, b, fin=0.4, fout=0.3):
    """alpha and slide offset for an element visible between a and b."""
    k = smooth(ramp(t, a, a + fin)) * (1 - smooth(ramp(t, b - fout, b)))
    return k, (1 - smooth(ramp(t, a, a + fin))) * 22

# ---------------- dust motes
MOTES = [(rng.random() * W, rng.random() * H, 2 + rng.random() * 5, 8 + rng.random() * 22, rng.random() * 6.28) for _ in range(70)]
def mote_sprite(r):
    s = int(r * 6); im = Image.new('L', (s, s), 0); ImageDraw.Draw(im).ellipse((s / 2 - r, s / 2 - r, s / 2 + r, s / 2 + r), fill=255)
    return im.filter(ImageFilter.GaussianBlur(r))
SPR = {}
def dust(img, t, amt=1.0, color=(255, 226, 170)):
    if amt <= 0: return img
    lay = Image.new('RGB', img.size, color)
    mask = Image.new('L', img.size, 0)
    for x, y, r, sp, ph in MOTES:
        rr = round(r)
        if rr not in SPR: SPR[rr] = mote_sprite(rr)
        s = SPR[rr]
        px = (x + 18 * math.sin(t * 0.4 + ph)) % W; py = (y - t * sp) % H
        a = (0.35 + 0.35 * math.sin(t * 1.3 + ph * 3)) * amt
        mask.paste(s.point(lambda p, a=a: int(p * a)), (int(px), int(py)), s)
    return Image.composite(lay, img, mask)

# ---------------- feature layout: gameplay inset + headline column
def feature_frame(t, name, a, b, head, sub, num, speed=1.0):
    lt = t - a
    fr = shot_frame(name, lt, speed)
    bg = fr.resize((W // 6, H // 6), Image.BILINEAR).filter(ImageFilter.GaussianBlur(4)).resize((W, H), Image.BILINEAR)
    bg = ImageEnhance.Brightness(bg).enhance(0.32)
    k = lt / max(0.1, b - a)
    sc = 0.705 + 0.02 * k
    iw, ih = int(W * sc), int(H * sc)
    ins = fr.resize((iw, ih), Image.LANCZOS)
    x0 = W - iw - 64; y0 = (H - ih) // 2
    sh = Image.new('L', (W, H), 0); ImageDraw.Draw(sh).rectangle([x0 + 10, y0 + 18, x0 + iw + 10, y0 + ih + 18], fill=200)
    bg.paste((0, 0, 0), (0, 0), sh.filter(ImageFilter.GaussianBlur(24)))
    bg.paste(ins, (x0, y0))
    d = ImageDraw.Draw(bg); d.rectangle([x0 - 1, y0 - 1, x0 + iw, y0 + ih], outline=(150, 122, 64), width=1)
    # headline column
    cx = 72; words = head.split(' ')
    lines = [' '.join(words[:len(words) // 2 + (len(words) % 2)]), ' '.join(words[len(words) // 2 + (len(words) % 2):])] if len(head) > 12 else [head]
    al, dy = appear(t, a + 0.08, b + 0.25, 0.35, 0.25)
    if num:
        put(bg, TL(('num', num), num, F_SANSB(24), BRASS, spacing=6, shadow=False), cx, 380, al, dy=dy)
        d.line([cx, 425, cx + 46 * al, 425], fill=BRASS, width=2)
    for i, ln in enumerate(lines):
        put(bg, TL(('h', ln), ln, F_HEAD(44), CREAM, spacing=3), cx, 448 + i * 58, al, dy=dy)
    yy = 448 + len(lines) * 58 + 26
    import textwrap
    for i, ln in enumerate(textwrap.wrap(sub, 22)):
        put(bg, TL(('s', ln), ln, F_SANS(25), DIM, shadow=False), cx, yy + i * 36, smooth(ramp(t, a + 0.3, a + 0.7)) * al, dy=dy)
    return bg

# ---------------- title card logo (same drawing as the loading screen), drawn progressively
LOGO = [
    [(8, 84), (88, 84)],
    [(14, 84), (14, 54), (60, 54), (60, 84)], [(10, 54), (64, 54)],
    [(60, 84), (60, 30), (76, 30), (76, 84)], [(57, 30), (79, 30)], [(59, 24), (68, 8), (77, 24), (59, 24)],
]
ARCH_X = [24, 36, 48]
def draw_logo(img, t, a, cx, cy, s=2.4):
    d = ImageDraw.Draw(img)
    def P(p): return (cx + (p[0] - 48) * s, cy + (p[1] - 48) * s)
    for k, path in enumerate(LOGO):
        prog = smooth(ramp(t, a + 0.15 * k, a + 0.15 * k + 0.9))
        if prog <= 0: continue
        segs = list(zip(path, path[1:])); L = sum(math.dist(p, q) for p, q in segs); left = L * prog
        for p, q in segs:
            seg = math.dist(p, q)
            if left <= 0: break
            f = min(1, left / seg); r = (p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f)
            d.line([P(p), P(r)], fill=BRASS, width=int(2.2 * s)); left -= seg
    k = smooth(ramp(t, a + 0.9, a + 1.6))
    for x in ARCH_X:
        if k > 0: d.arc([P((x - 3, 68)), P((x + 3, 74))], 180, 360, fill=(207, 106, 76), width=int(2 * s)); d.line([P((x - 3, 71)), P((x - 3, 76))], fill=(207, 106, 76), width=int(2 * s)); d.line([P((x + 3, 71)), P((x + 3, 76))], fill=(207, 106, 76), width=int(2 * s))
    g = smooth(ramp(t, a + 1.4, a + 2.0))
    if g > 0:
        glow = Image.new('L', img.size, 0); ImageDraw.Draw(glow).ellipse([P((68 - 9, 38 - 9)), P((68 + 9, 38 + 9))], fill=int(255 * g * (0.75 + 0.25 * math.sin(t * 3))))
        img.paste((255, 207, 106), (0, 0), glow.filter(ImageFilter.GaussianBlur(12)))
        ImageDraw.Draw(img).ellipse([P((65, 35)), P((71, 41))], fill=(255, 243, 207))

# ---------------- the whole timeline
TITLE_BG = None
def title_bg(t):
    global TITLE_BG
    if TITLE_BG is None:
        im = Image.open(frames_of('s13_hall')[0]).convert('RGB').filter(ImageFilter.GaussianBlur(6))
        TITLE_BG = ImageEnhance.Brightness(im).enhance(0.28)
    k = ramp(t, T.TITLE[0], T.TOTAL)
    z = 1.0 + 0.06 * k; w, h = int(W * z), int(H * z)
    return TITLE_BG.resize((w, h), Image.BILINEAR).crop(((w - W) // 2, (h - H) // 2, (w - W) // 2 + W, (h - H) // 2 + H))

def render(t):
    # ---- cold open
    if t < T.COLD[1]:
        img = Image.new('RGB', (W, H), (0, 0, 0))
        s = 'EL PASO, TEXAS  ·  1906'
        n = int(len(s) * smooth(ramp(t, 0.8, 2.6)))
        al = 1 - smooth(ramp(t, 4.5, 5.3))
        full = TL(('cold', len(s)), s, F_HEAD(40), BRASS, spacing=12, shadow=False)
        x0 = W / 2 - (full[0].width - 2 * full[1]) / 2
        if n: put(img, TL(('cold', n), s[:n], F_HEAD(40), BRASS, spacing=12, shadow=False), x0, H / 2 - 30, al)
        return finish(img, t, grain=0.035, vignette=0)
    # ---- tower
    if t < T.TOWER[1]:
        lt = t - T.TOWER[0]
        img = shot_frame('s01_tower', lt)
        base = Image.new('RGB', (W, H)); base.paste(img, (0, 105)); img = base   # keep the spire clear of the top bar
        img = dust(img, t, 0.5)
        img = letterbox(img, 1)
        a1, d1 = appear(t, 6.6, 9.6); a2, d2 = appear(t, 9.9, 12.9)
        put(img, TL('t1', 'UNION DEPOT  ·  EL PASO', F_HEAD(30), CREAM, spacing=8, shadow=False), W / 2, H - BAR / 2 - 22, a1, 'c')
        put(img, TL('t2', 'The first station in the U.S. built for international traffic.', F_ITAL(32), CREAM, shadow=False), W / 2, H - BAR / 2 - 24, a2, 'c')
        img = fade(img, smooth(ramp(t, T.TOWER[0], T.TOWER[0] + 1.2)))
        return finish(img, t, warm=0.6)
    # ---- hall
    if t < T.HALL[1]:
        lt = t - T.HALL[0]
        img = shot_frame('s02_hall', lt)
        img = dust(img, t, 0.7)
        img = letterbox(img, 1)
        a1, _ = appear(t, 13.6, 19.0)
        put(img, TL('h1', 'For a century, the world passed through these doors.', F_ITAL(32), CREAM, shadow=False), W / 2, H - BAR / 2 - 24, a1, 'c')
        img = fade(img, 1 - smooth(ramp(t, T.HALL[1] - 0.5, T.HALL[1])))
        return finish(img, t, warm=0.6)
    # ---- some never left
    if t < T.NEVER[1]:
        img = Image.new('RGB', (W, H), (0, 0, 0))
        a, _ = appear(t, 19.7, 21.35, 0.5, 0.4)
        put(img, TL('nv', 'Some never left.', F_ITAL(64), CREAM, shadow=False), W / 2, H / 2 - 50, a, 'c')
        return finish(img, t, grain=0.05, vignette=0)
    # ---- ghost
    if t < T.GHOST[1]:
        lt = t - T.GHOST[0]
        img = shot_frame('s03_ghost', lt)
        img = dust(img, t, 1.0, (200, 230, 255))
        img = letterbox(img, 1)
        a1, _ = appear(t, 23.2, 27.0)
        put(img, TL('g1', 'The past isn’t finished with this place.', F_ITAL(32), CREAM, shadow=False), W / 2, H - BAR / 2 - 24, a1, 'c')
        img = fade(img, smooth(ramp(t, T.GHOST[0], T.GHOST[0] + 0.8)))
        return finish(img, t, grain=0.06)
    # ---- the Stationmaster (real UI), bars open up
    if t < T.MASTER[1]:
        lt = t - T.MASTER[0]
        img = shot_frame('s04_master', lt)
        img = letterbox(img, 1 - smooth(ramp(t, T.MASTER[0], T.MASTER[0] + 0.6)))
        img = fade(img, 1 - smooth(ramp(t, T.MASTER[1] - 0.25, T.MASTER[1])), (0, 0, 0))
        return finish(img, t, grain=0.05)
    # ---- features
    if t < T.FEAT_END:
        for i, (name, a, b, head, sub) in enumerate(T.FEATS):
            if a <= t < b:
                img = feature_frame(t, name, a, b, head, sub, f'0{i + 1}')
                img = flash(img, 1 - ramp(t, a, a + 0.15)) if i else fade(img, smooth(ramp(t, a, a + 0.2)))
                return finish(img, t, grain=0.03, vignette=0.6)
        for name, a, b, year in T.ERA_T:
            if a <= t < b:
                lt = t - a
                img = shot_frame(name, lt, speed=40 / ((b - a) * FPS))
                img = letterbox(img, 1)
                k = smooth(ramp(t, a, a + 0.25))
                put(img, TL(('y', year), year, F_HEAD(210), CREAM, spacing=10, glow=(255, 214, 150, 160)), W / 2, H / 2 - 150, k * (1 - 0.6 * ramp(t, b - 0.2, b)), 'c')
                put(img, TL('six', 'SIX ERAS  ·  ONE STATION', F_HEAD(30), BRASS, spacing=10, shadow=False), W / 2, H - BAR / 2 - 22, 1.0, 'c')
                img = flash(img, 1 - ramp(t, a, a + 0.12))
                return finish(img, t, grain=0.06)
        name, a, b = T.END_T
        img = feature_frame(t, name, a, b, 'RESTORE ITS MEMORY', 'Your score rebuilds the depot, layer by layer', '07')
        img = flash(img, 1 - ramp(t, a, a + 0.15))
        img = fade(img, 1 - smooth(ramp(t, b - 0.35, b)))
        return finish(img, t, grain=0.03, vignette=0.6)
    # ---- breath
    if t < T.TITLE[0]:
        return finish(Image.new('RGB', (W, H), (0, 0, 0)), t, grain=0.05, vignette=0)
    # ---- title card
    img = title_bg(t)
    a0 = T.TITLE[0]
    img = dust(img, t, 0.9)
    draw_logo(img, t, a0 + 0.1, W / 2, 205, 2.3)
    k1 = smooth(ramp(t, a0 + 0.6, a0 + 1.5))
    put(img, TL('e1', 'ECHOES OF', F_HEAD(56), CREAM, spacing=18, glow=(255, 220, 160, 90)), W / 2, 330, k1, 'c', dy=(1 - k1) * 18)
    k2 = smooth(ramp(t, a0 + 0.9, a0 + 1.9))
    put(img, TL('e2', 'Union Depot', F_TITLE(150), BRASS, glow=(255, 200, 120, 150)), W / 2, 385, k2, 'c', dy=(1 - k2) * 24)
    put(img, TL('e3', 'A 360° detective game set in a real 1906 railroad station', F_ITAL(34), CREAM), W / 2, 590, smooth(ramp(t, a0 + 2.3, a0 + 3.0)), 'c')
    put(img, TL('e4', '12 REAL SCENES   ·   6 SPIRITS   ·   26 ARCHIVE CARDS   ·   ORIGINAL SCORE', F_SANSB(22), DIM, spacing=4, shadow=False), W / 2, 660, smooth(ramp(t, a0 + 3.2, a0 + 3.9)), 'c')
    k5 = smooth(ramp(t, a0 + 4.4, a0 + 5.1))
    put(img, TL('e5', 'PLAY FREE IN YOUR BROWSER', F_SANSB(26), BRASS, spacing=8, shadow=False), W / 2, 760, k5, 'c')
    put(img, TL('e6', 'uniondepot.sepafshar.com', F_SERIF(58), CREAM), W / 2, 800, k5, 'c')
    put(img, TL('e7', 'Also on itch.io  ·  Desktop and mobile  ·  No install', F_SANS(24), DIM, shadow=False), W / 2, 882, smooth(ramp(t, a0 + 5.0, a0 + 5.6)), 'c')
    put(img, TL('e8', 'A research game by Sepehr Vaez Afshar, Sarvin Eshaghi & Mahyar Hadighi  ·  Texas Tech University  ·  eCAADe RIS 2023', F_SANS(19), (150, 138, 120), shadow=False), W / 2, 1012, smooth(ramp(t, a0 + 6.0, a0 + 6.8)), 'c')
    img = flash(img, 1 - ramp(t, a0, a0 + 0.5), (255, 240, 215))
    img = fade(img, 1 - smooth(ramp(t, T.TITLE[1], T.TOTAL - 0.6)))
    return finish(img, t, grain=0.04)

def main():
    os.makedirs('out', exist_ok=True)
    if '--preview' in sys.argv:
        os.makedirs('out/review', exist_ok=True)
        times = [float(x) for x in sys.argv[sys.argv.index('--preview') + 1:]] or list(range(0, int(T.TOTAL)))
        for tt in times:
            Image.fromarray(render(tt)).save(f'out/review/{tt:05.1f}.jpg', quality=88)
        print('review frames:', len(times)); return
    n = int(round(T.TOTAL * FPS))
    cmd = [FF, '-y', '-hide_banner', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
           '-i', 'out/score.wav', '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
           '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', '-shortest', 'out/echoes-of-union-depot-trailer.mp4']
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for i in range(n):
        p.stdin.write(render(i / FPS).tobytes())
        if i % 150 == 0: print(f'{i}/{n}', flush=True)
    p.stdin.close(); p.wait()
    print('done', p.returncode)

if __name__ == '__main__':
    main()
