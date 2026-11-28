"""After edit.py: YouTube thumbnail (1280x720), 1-fps contact sheet, captions (.srt), loudness report."""
import subprocess, os, re
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
import edit as E
import timeline as T

FF = E.FF
OUT = 'out'
VIDEO = f'{OUT}/echoes-of-union-depot-trailer.mp4'

# ---- thumbnail: the ghost in the waiting room, big title
fr = Image.open(E.frames_of('s03_ghost')[-1]).convert('RGB')
base = fr.resize((E.W // 8, E.H // 8)).filter(ImageFilter.GaussianBlur(3)).resize((E.W, E.H))
ramp_ = Image.linear_gradient('L').rotate(90, expand=True).resize((400, E.H))
mask = Image.new('L', (E.W, E.H), 0); mask.paste(255, (960, 0, E.W, E.H)); mask.paste(ramp_, (560, 0))
shifted = Image.new('RGB', (E.W, E.H)); shifted.paste(fr, (560, 0))
base = Image.composite(shifted, base, mask)   # the echo sits right of the title; soft seam
th = ImageEnhance.Brightness(base).enhance(0.8)
grad = Image.new('L', (E.W, E.H), 0); d = ImageDraw.Draw(grad)
for x in range(E.W): d.line([(x, 0), (x, E.H)], fill=int(235 * max(0, 1 - x / (E.W * 0.62))))
th.paste((10, 7, 6), (0, 0), grad)
E.put(th, E.text_layer('EL PASO, TEXAS  ·  1906', E.F_HEAD(44), E.BRASS, spacing=10), 110, 250)
E.put(th, E.text_layer('Echoes of', E.F_HEAD(130), E.CREAM, glow=(255, 220, 160, 110)), 100, 315)
E.put(th, E.text_layer('Union Depot', E.F_TITLE(170), E.BRASS, glow=(255, 200, 120, 160)), 95, 450)
E.put(th, E.text_layer('A 360° DETECTIVE GAME', E.F_SANSB(46), E.CREAM, spacing=8), 110, 680)
th.resize((1280, 720), Image.LANCZOS).save(f'{OUT}/thumbnail.jpg', quality=92)

# ---- contact sheet, one frame per second
n = int(T.TOTAL)
subprocess.run([FF, '-y', '-loglevel', 'error', '-i', VIDEO, '-vf', 'fps=1,scale=320:-1,tile=10x9', '-frames:v', '1', f'{OUT}/contact_sheet_1fps.jpg'], check=True)

# ---- captions for the on-screen lines
def ts(s):
    h, m = int(s // 3600), int(s % 3600 // 60); sec = s % 60
    return f'{h:02d}:{m:02d}:{int(sec):02d},{int((sec % 1) * 1000):03d}'
cues = [(0.8, 5.0, 'El Paso, Texas · 1906'), (6.6, 9.6, 'Union Depot · El Paso'), (9.9, 12.9, 'The first station in the U.S. built for international traffic.'),
        (13.6, 19.0, 'For a century, the world passed through these doors.'), (19.7, 21.35, 'Some never left.'), (23.2, 27.0, 'The past isn’t finished with this place.')]
for name, a, b, h, s in T.FEATS: cues.append((a, b, f'{h.title()}. {s}.'))
cues.append((T.ERA_T[0][1], T.ERA_T[-1][2], 'Six eras · one station: 1881, 1905, 1909, 1926, 1941, 1960'))
cues.append((T.END_T[1], T.END_T[2], 'Restore its memory. Your score rebuilds the depot, layer by layer.'))
cues.append((T.TITLE[0] + 1, T.TITLE[1], 'Echoes of Union Depot. A 360° detective game set in a real 1906 railroad station. Play free in your browser: uniondepot.sepafshar.com'))
with open(f'{OUT}/echoes-of-union-depot-trailer.srt', 'w') as f:
    for i, (a, b, txt) in enumerate(cues, 1): f.write(f'{i}\n{ts(a)} --> {ts(b)}\n{txt}\n\n')

# ---- loudness
r = subprocess.run([FF, '-hide_banner', '-nostats', '-i', VIDEO, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
I = re.findall(r'I:\s+(-?[\d.]+) LUFS', r)[-1]; P = re.findall(r'Peak:\s+(-?[\d.]+) dBFS', r)[-1]
print(f'thumbnail, contact sheet, captions written. Loudness {I} LUFS, true peak {P} dBTP')
