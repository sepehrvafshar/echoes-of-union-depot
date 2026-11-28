# Trailer (84 s)

Everything is generated: footage is rendered by the game itself, music is composed in code.

1. Serve the game: `python3 -m http.server 8787 --bind 127.0.0.1` from the repo root.
2. `npm i` here, then `node capture.mjs` (frames from headless Chromium, 1920x1080; pass shot names to redo one).
3. `python3 score.py` (original score to out/score.wav).
4. `python3 edit.py` (titles, grade, grain, letterbox; pipes to ffmpeg) then `python3 package.py` (thumbnail, captions, contact sheet, loudness).

`timeline.py` holds the shared timeline. Preview single frames with `python3 edit.py --preview 12 40.5`.
