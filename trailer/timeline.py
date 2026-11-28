"""One timeline for picture and sound (seconds). Feature section is locked to a 105 BPM beat grid."""
FPS = 30
BEAT = 60 / 105

COLD = (0.0, 5.5)
TOWER = (5.5, 13.0)
HALL = (13.0, 19.5)
NEVER = (19.5, 21.5)
GHOST = (21.5, 27.2)
MASTER = (27.2, 32.5)

FEAT_START = 32.5
# (shot dir, beats, headline, subline)
FEATURES = [
    ('s05_walk', 6, 'WALK THE REAL DEPOT', '12 scenes in 360°, photographed on site'),
    ('s06_glint', 7, 'FIND WHAT THEY LOST', 'Six objects hidden across the station'),
    ('s07_archive', 6, 'UNCOVER ITS HISTORY', '26 archive cards drawn from real records'),
    ('s08_quiz', 7, 'EVERY ANSWER MATTERS', 'A wrong answer costs you a lantern'),
    ('s09_freed', 5, 'SET THE ECHOES FREE', 'Each one carries a piece of the past'),
    ('s10_train', 5, 'RACE THE TRAIN', 'The train to Ciudad Juárez won’t wait'),
]
ERAS = [('s11a_1881', '1881'), ('s11b_1905', '1905'), ('s11c_1909', '1909'), ('s11d_1926', '1926'), ('s11e_1941', '1941'), ('s11f_1960', '1960')]
ERA_BEATS = 2
END_BEATS = 8   # s12_end, "RESTORE ITS MEMORY"


def feature_times():
    t = FEAT_START
    out = []
    for name, beats, h, s in FEATURES:
        out.append((name, t, t + beats * BEAT, h, s))
        t += beats * BEAT
    eras = []
    for name, year in ERAS:
        eras.append((name, t, t + ERA_BEATS * BEAT, year))
        t += ERA_BEATS * BEAT
    end = ('s12_end', t, t + END_BEATS * BEAT)
    t += END_BEATS * BEAT
    return out, eras, end, t


FEATS, ERA_T, END_T, FEAT_END = feature_times()
BREATH = (FEAT_END, FEAT_END + 1.5)
TITLE = (BREATH[1], BREATH[1] + 14.0)
TOTAL = TITLE[1] + 4.0
