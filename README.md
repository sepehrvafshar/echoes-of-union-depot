# Echoes of Union Depot

A 360° detective game set in El Paso’s Union Passenger Station (Daniel H. Burnham & Company, 1906), listed on the National Register of Historic Places since 1975. You play a time-traveling detective sent by the Stationmaster to free six spirits, each tied to a moment in the depot’s history, from the 1881 arrival of the railroads to Elvis Presley’s 1960 stopover.

**Play:** https://uniondepot.sepafshar.com · also on [itch.io](https://sepehrvafshar.itch.io/echoes-of-union-depot)

## How it plays

- Walk through 12 on-site panoramas of the depot, inside and out.
- **Catch the train**: a 90-second opening dash to the tracks.
- **Echoes**: six spirits have each lost an object somewhere in the station. Find the glinting object, bring it back, and answer their question about the depot’s history.
- **Archive cards**: 26 short history cards hold the answers.
- **Lanterns**: wrong answers cost one, and freeing an echo restores one.
- **Restoration**: your score decides how much of the depot’s memory is restored at the end.

A short loading screen (once per session) shares facts about the station, and a guided tour walks new players through the controls (replay it from Help). Progress is saved in the browser. The game also works with the keyboard alone (arrows to look, Tab to reach markers, J journal, M map, H help) and honors reduced-motion settings.

## About the project

First presented at eCAADe RIS 2023 (Tallinn):

Vaez Afshar, S., Eshaghi, S., & Hadighi, M. (2023). *Echoes of Union Depot: A virtual reality educational game for historic preservation and public awareness.* [ResearchGate](https://www.researchgate.net/publication/376397157_Echoes_of_Union_Depot_A_virtual_reality_educational_game_for_historic_preservation_and_public_awareness)

The 2023 version was built in 3DVista Virtual Tour Pro. This web edition (2026) is a dependency-free rebuild: a small WebGL viewer for the smartphone panoramas, plain ES modules, and synthesized Web Audio: sound effects and a calm generative parlor waltz (piano, music box and strings) that turns gramophone-muffled when a spirit speaks. It has no frameworks and no build step. Its only outside request is an anonymous visit counter (sepafshar.com/assets/app.js: no cookies, no IP address stored, respects Do Not Track) that records the game being opened and a few moments of play: started, first spirit freed, halfway, all spirits freed, finished.

Historical content comes from the *El Paso Union Passenger Station* brochure (El Paso Community Foundation, Harvey Girls of El Paso, and Texas Tech University College of Architecture – El Paso, 2021) and the 1975 National Register nomination. The spirits are fictional composite characters.

## Running locally

Serve the folder with any static server, for example:

```
python3 -m http.server 8787
```

Then open http://localhost:8787. ES modules don’t load from `file://`, so a server is needed. Add `?debug` to expose helpers on `window`, or `?q=4k` / `?q=8k` to force a texture size.

## Project layout

```
index.html          page shell and UI
css/style.css       styles
js/viewer.js        cylindrical panorama renderer (WebGL2, WebGL1 fallback)
js/game.js          game logic, UI, save/load
js/data.js          scenes, hotspots, spirits, archive cards
js/audio.js         synthesized sound effects
js/intro.js         loading screen with station facts
js/tour.js          guided tour with spotlight
js/music.js         generative background music (F-major waltz, reverb, time-slip filter)
assets/pano/        <scene>-8k / -4k / -thumb.webp panoramas
scripts/            build_panos.py (source JPG → WebP), package-itch.sh
```

To regenerate the panoramas from the original photos: `python3 scripts/build_panos.py <photos-dir> assets/pano` (needs Pillow).

## Deploying

- **Cloudflare**: `npx wrangler deploy` publishes the folder as a static-assets Worker at `uniondepot.sepafshar.com` (see `wrangler.jsonc`; `.assetsignore` keeps repo files out of the upload).
- **itch.io** ([project page](https://sepehrvafshar.itch.io/echoes-of-union-depot)): `scripts/package-itch.sh` writes `dist/echoes-of-union-depot-web.zip` (4k panoramas only, about 6 MB). Upload it as an HTML file with “This file will be played in the browser” ticked, embed size 960×540, mobile friendly, fullscreen button on. A file with the same name replaces the old upload.
- **Embedding**:

```html
<iframe src="https://uniondepot.sepafshar.com/" title="Echoes of Union Depot" allow="fullscreen; autoplay" allowfullscreen loading="lazy" style="width:100%;aspect-ratio:16/9;border:0;border-radius:12px"></iframe>
```

## License

Code: MIT (`LICENSE`). Photographs and narrative text: CC BY-NC-SA 4.0 (`LICENSE-CONTENT.md`).
