// Capture every trailer shot from the real game, frame by frame, at 1920x1080.
// Usage: node capture.mjs [shotName ...]   (no names = all shots)
import { open, shot, waitFullRes, matchAnimSpeed } from './lib.mjs';

const only = new Set(process.argv.slice(2));
const { browser, page, cdp } = await open();
await page.addStyleTag({ content: `
  .cine-only-spirit .badge { display: none !important; }
  .force-tip .tip { opacity: 1 !important; }
  #depot .layer { transition: none !important; }
  #fade { transition: none !important; }
  .cine-only-spirit .hs-spirit { width: 150px !important; height: 236px !important; }
  .cine-glint .hs-glint svg { animation: none !important; width: 44px !important; height: 44px !important; filter: drop-shadow(0 0 8px #fff6d0) drop-shadow(0 0 18px rgba(255,220,150,.9)) !important; }
  .cine-big .hs-spirit.master { width: 120px !important; height: 190px !important; }
` });

// Start a game once; afterwards each shot rearranges state directly.
await page.evaluate(() => document.querySelector('#btn-start').click());
await page.waitForTimeout(2500);
await matchAnimSpeed(cdp, 450);

const W8 = (ms) => page.waitForTimeout(ms);
const ev = (fn, arg) => page.evaluate(fn, arg);

async function scene(id, u, { phase = 'play', clean = true, hs = false, sepia = 0, setup } = {}) {
  await ev(({ id, u, phase, clean, hs, sepia }) => {
    document.querySelectorAll('#dialog, #card, #journal, #map, #help, #about').forEach((m) => { m.hidden = true; });
    document.querySelector('#end-screen').hidden = true;
    document.querySelector('#timer').hidden = true;
    document.querySelector('#toasts').innerHTML = '';
    const s = S();
    s.phase = phase;
    s.scene = id;
    document.body.className = '';
    if (clean) document.body.classList.add('cine');
    if (!hs) document.body.classList.add('cine-nohs');
    viewer.sepia = viewer.sepiaTarget = sepia;
    if (sepia > 0.3) document.body.classList.add('timeslip');
    window.__u = u;
  }, { id, u, phase, clean, hs, sepia });
  await ev(async ({ id, u }) => { await showScene(id, { yaw: viewer.yawFor(u) }); updateSceneLabel(); renderHud(); }, { id, u });
  await waitFullRes(page);
  if (setup) { await setup(); }
  await W8(300);
}
const want = (n) => !only.size || only.has(n);

// ---- S1: exterior, slow push on the bell tower
if (want('s01_tower')) {
  await scene('plaza', 0.03);
  await shot(page, 's01_tower', 225, `(i, t) => { viewer.yaw = viewer.yawFor(0.025 + 0.085 * t); viewer.fov = 0.98 - 0.22 * t; viewer.pitch = 0.03 + 0.06 * t; viewer._clampView(); }`);
}
// ---- S2: the grand waiting room
if (want('s02_hall')) {
  await scene('hall', 0.6);
  await shot(page, 's02_hall', 195, `(i, t) => { viewer.yaw = viewer.yawFor(0.60 - 0.13 * t); viewer.fov = 1.0 - 0.08 * t; viewer.pitch = 0.02; viewer._clampView(); }`);
}
// ---- S3: time slips, an echo appears on the benches
if (want('s03_ghost')) {
  await scene('hall', 0.15, { hs: true });
  await ev(() => { S().spirits = {}; document.body.classList.add('cine-only-spirit'); buildHotspots('hall'); });
  await shot(page, 's03_ghost', 170, `(i, t) => {
    viewer.yaw = viewer.yawFor(0.150 + 0.045 * t); viewer.fov = 0.92 - 0.18 * t; viewer.pitch = -0.02; viewer._clampView();
    const s = Math.min(1, Math.max(0, (t - 0.15) / 0.45)); viewer.sepia = viewer.sepiaTarget = 0.88 * s;
    document.body.classList.toggle('timeslip', s > 0.5);
    const g = document.querySelector('.hs-spirit'); if (g) g.style.opacity = Math.min(1, Math.max(0, (t - 0.45) / 0.35));
  }`);
}
// ---- S4: the Stationmaster (real game UI)
if (want('s04_master')) {
  await scene('plaza', 0.29, { phase: 'intro', clean: false, hs: true, sepia: 0.85 });
  await ev(async () => { document.body.classList.add('cine-big'); buildHotspots('plaza'); talkMaster(); });
  await W8(900);
  for (let k = 0; k < 2; k++) { await ev(() => document.querySelector('#dlg-actions button').click()); await W8(400); }
  await shot(page, 's04_master', 160, `(i, t) => { viewer.yaw = viewer.yawFor(0.285 + 0.03 * t); viewer.fov = 0.96 - 0.08 * t; viewer.pitch = -0.04; viewer._clampView(); }`);
}
// ---- S5: walk (arrow and its label)
if (want('s05_walk')) {
  await scene('portico', 0.30, { clean: false, hs: true });
  await ev(() => { S().spirits = { draftsman: 'freed' }; buildHotspots('portico'); const l = [...document.querySelectorAll('.hs-link')].find((e) => /inside/i.test(e.getAttribute('aria-label'))); if (l) l.classList.add('force-tip'); });
  await shot(page, 's05_walk', 110, `(i, t) => { viewer.yaw = viewer.yawFor(0.26 - 0.20 * t); viewer.fov = 0.98 - 0.15 * t; viewer.pitch = -0.06; viewer._clampView(); }`);
}
// ---- S6: a glint near the stairs, then the found card
if (want('s06_glint')) {
  await scene('vestibule', 0.88, { clean: false, hs: true });
  await ev(() => { const s = S(); s.artifacts = s.artifacts.filter((a) => a !== 'blueprint'); s.spirits = { draftsman: 'seeking' }; buildHotspots('vestibule'); });
  await ev(() => document.body.classList.add('cine-glint'));
  await shot(page, 's06_glint', 132, `(i, t) => {
    const k = Math.min(1, i / 60), e = k * k * (3 - 2 * k);
    viewer.yaw = viewer.yawFor(0.86 + 0.045 * e); viewer.fov = 0.95 - 0.3 * e; viewer.pitch = -0.40; viewer._clampView();
    const g = document.querySelector('.hs-glint svg');
    if (g) { const p = 0.5 + 0.5 * Math.sin(i * 0.35); g.style.transform = 'scale(' + (1.2 + 0.9 * p) + ') rotate(' + (i * 3) + 'deg)'; g.style.opacity = 0.65 + 0.35 * p; }
    if (i === 72) pickUp('blueprint');
  }`, { ease: false });
}
// ---- S7: an archive card about the mural
if (want('s07_archive')) {
  await scene('mural', 0.6, { clean: false, hs: true });
  await ev(() => { buildHotspots('mural'); const b = [...document.querySelectorAll('.hs-info')].find((e) => /Downey/.test(e.getAttribute('aria-label'))); b && b.click(); });
  await W8(600);
  await shot(page, 's07_archive', 105, `(i, t) => { viewer.yaw = viewer.yawFor(0.60 + 0.04 * t); viewer.fov = 0.95; viewer.pitch = 0; viewer._clampView(); }`);
}
// ---- S8: a question; a wrong answer costs a lantern
if (want('s08_quiz')) {
  await scene('portico', 0.15, { clean: false, hs: true, sepia: 0.85 });
  await ev(() => { const s = S(); if (!s.artifacts.includes('blueprint')) s.artifacts.push('blueprint'); s.spirits = { draftsman: 'seeking' }; s.attempts = {}; s.lanterns = 3; renderHud(); buildHotspots('portico'); talkSpirit('draftsman'); });
  await W8(900);
  for (let k = 0; k < 2; k++) { await ev(() => document.querySelector('#dlg-actions button').click()); await W8(400); }
  await shot(page, 's08_quiz', 115, `(i, t) => {
    viewer.yaw = viewer.yawFor(0.145 + 0.02 * t); viewer.fov = 0.9; viewer.pitch = -0.04; viewer._clampView();
    if (i === 55) { const b = document.querySelectorAll('#dlg-actions button')[0]; b.classList.add('wrong'); b.disabled = true; S().lanterns = 2; renderHud(); }
  }`, { ease: false });
}
// ---- S9: the right answer frees the echo
if (want('s09_freed')) {
  await scene('portico', 0.15, { clean: false, hs: true, sepia: 0.85 });
  await ev(() => { const s = S(); if (!s.artifacts.includes('blueprint')) s.artifacts.push('blueprint'); s.spirits = { draftsman: 'seeking' }; s.attempts = {}; s.lanterns = 2; renderHud(); buildHotspots('portico'); talkSpirit('draftsman'); });
  await W8(900);
  for (let k = 0; k < 2; k++) { await ev(() => document.querySelector('#dlg-actions button').click()); await W8(400); }
  await ev(() => document.querySelectorAll('#dlg-actions button')[1].click());
  await W8(700);
  await shot(page, 's09_freed', 95, `(i, t) => { viewer.yaw = viewer.yawFor(0.15 + 0.02 * t); viewer.fov = 0.9 - 0.05 * t; viewer.pitch = -0.04; viewer._clampView(); }`);
}
// ---- S10: the train will not wait
if (want('s10_train')) {
  await scene('west-lot', 0.30, { phase: 'play', clean: false, hs: true });
  await ev(() => { const s = S(); s.phase = 'play'; buildHotspots('west-lot'); const tm = document.querySelector('#timer'); tm.hidden = false; tm.classList.add('urgent'); });
  await shot(page, 's10_train', 96, `(i, t) => {
    viewer.yaw = viewer.yawFor(0.30 - 0.09 * t); viewer.fov = 0.95 - 0.12 * t; viewer.pitch = -0.05; viewer._clampView();
    const sec = Math.max(0, 9 - Math.floor(i / 30)); document.querySelector('#timer-val').textContent = '0:0' + sec;
  }`);
}
// ---- S11: six eras, one station (clean, sepia)
const eras = [['s11a_1881', 'tracks', 0.58, 0.68], ['s11b_1905', 'portico', 0.02, 0.10], ['s11c_1909', 'baggage', 0.44, 0.53], ['s11d_1926', 'lunchroom', 0.44, 0.52], ['s11e_1941', 'plaza', 0.05, 0.11], ['s11f_1960', 'hall', 0.25, 0.32]];
for (const [name, id, a, b] of eras) {
  if (!want(name) && !want('s11')) continue;
  await scene(id, a, { sepia: 0.88 });
  await ev(() => document.body.classList.add('timeslip'));
  await shot(page, name, 40, `(i, t) => { viewer.yaw = viewer.yawFor(${a} + ${b - a} * t); viewer.fov = 0.9 - 0.1 * t; viewer.pitch = 0.0; viewer._clampView(); }`, { ease: false });
}
// ---- S12: restoration ending
if (want('s12_end')) {
  await scene('mural', 0.45, { clean: false });
  await ev(() => {
    const s = S();
    ['spike', 'blueprint', 'telegram', 'fork', 'brick', 'ticket'].forEach((a) => { if (!s.artifacts.includes(a)) s.artifacts.push(a); });
    ['foreman', 'draftsman', 'telegrapher', 'harveygirl', 'bricklayer', 'fan'].forEach((k) => { s.spirits[k] = 'freed'; });
    for (const sc of Object.values(SCENES)) for (const i of sc.info) if (!s.info.includes(i.id)) s.info.push(i.id);
    s.score = 1068; s.startedAt = Date.now() - 16 * 60000;
    endGame(true);
    document.querySelectorAll('#depot .layer[data-t]').forEach((l) => { l.classList.add('on'); l.style.opacity = 0; });
  });
  await W8(300);
  await shot(page, 's12_end', 130, `(i, t) => {
    viewer.yaw = viewer.yawFor(0.45 + 0.03 * t); viewer.dirty = true;
    document.querySelectorAll('#depot .layer[data-t]').forEach((l, k) => { l.style.opacity = Math.min(1, Math.max(0, (t * 1.25 - k * 0.15) / 0.18)); });
  }`, { ease: false });
}
// ---- S13: stills for the title card
if (want('s13_stills')) {
  await scene('hall', 0.5);
  await shot(page, 's13_hall', 1, `(i, t) => { viewer.yaw = viewer.yawFor(0.5); viewer.fov = 1.0; viewer.pitch = 0; viewer._clampView(); }`);
  await scene('plaza', 0.09);
  await shot(page, 's13_tower', 1, `(i, t) => { viewer.yaw = viewer.yawFor(0.085); viewer.fov = 0.9; viewer.pitch = 0.08; viewer._clampView(); }`);
}
await browser.close();
console.log('done');
