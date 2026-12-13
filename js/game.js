import { PanoViewer } from './viewer.js';
import { Sound } from './audio.js';
import { SCENES, MAP, ARTIFACTS, SPIRITS, STORY, SCORE, TRAIN_SECONDS, MAX_LANTERNS } from './data.js';
import { runIntro } from './intro.js';
import { runTour } from './tour.js';

const $ = (s) => document.querySelector(s);
const SAVE_KEY = 'eoud-save-v1';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sound = new Sound();
const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');

const TOTAL_INFO = Object.values(SCENES).reduce((n, s) => n + s.info.length, 0);
const MAX_SCORE = TOTAL_INFO * SCORE.info + Object.keys(ARTIFACTS).length * SCORE.artifact
  + Object.keys(SPIRITS).length * SCORE.spiritFirstTry + SCORE.trainBase + TRAIN_SECONDS;

// ---------------------------------------------------------------- state
function freshState() {
  return {
    v: 1, scene: 'plaza', phase: 'intro', score: 0, lanterns: MAX_LANTERNS,
    info: [], artifacts: [], spirits: {}, attempts: {}, visited: ['plaza'],
    trainLeft: TRAIN_SECONDS, trainResult: null, startedAt: Date.now(), endedAt: null,
  };
}
let S = freshState();
const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch {} };
const load = () => { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); return s && s.v === 1 ? s : null; } catch { return null; } };
const spiritState = (id) => S.spirits[id] || 'unmet';
const freedCount = () => Object.values(S.spirits).filter((x) => x === 'freed').length;
// Key moments for the play funnel on sepafshar.com/stats (anonymous counts; does nothing if the counter did not load).
const marked = new Set();
const mark = (name) => { if (marked.has(name)) return; marked.add(name); try { window.SVA_APP && window.SVA_APP.event(name); } catch {} };
const restoredPct = () => Math.max(0, Math.min(100, Math.round(S.score / MAX_SCORE * 100)));

// ---------------------------------------------------------------- viewer & textures
let viewer;
try {
  viewer = new PanoViewer($('#pano'), { reducedMotion });
} catch (err) {
  document.body.innerHTML = `<div class="fatal"><div><h1>Echoes of Union Depot</h1><p>This game needs WebGL, which isn’t available in this browser.</p><p><small>${String(err.message || err)}</small></p></div></div>`;
  throw err;
}
const hiRes = viewer.maxTex >= 8192 && (screen.width * (devicePixelRatio || 1)) >= 1400 && !(navigator.deviceMemory && navigator.deviceMemory < 4);
let QUALITY = params.get('q') || (hiRes ? '8k' : '4k');
const blobCache = new Map();
const fetchBlob = (url) => {
  if (!blobCache.has(url)) blobCache.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.blob(); }));
  return blobCache.get(url);
};
async function decode(blob) {
  if (window.createImageBitmap) {
    try { return await createImageBitmap(blob); } catch {}
  }
  const img = new Image();
  img.src = URL.createObjectURL(blob);
  await img.decode();
  return img;
}
const panoUrl = (id, q) => `assets/pano/${id}-${q}.webp`;
// Full-size panorama; builds without 8k files (the itch.io zip) fall back to 4k.
function fetchFull(id) {
  return fetchBlob(panoUrl(id, QUALITY)).catch((err) => {
    if (QUALITY === '4k') throw err;
    QUALITY = '4k';
    return fetchBlob(panoUrl(id, '4k'));
  });
}

let loadToken = 0;
async function showScene(id, { yaw } = {}) {
  const token = ++loadToken;
  const sc = SCENES[id];
  $('#loading').hidden = false;
  const thumb = await decode(await fetchBlob(panoUrl(id, 'thumb')));
  if (token !== loadToken) return;
  viewer.fov = viewer.defaultFov();
  viewer.setImage(thumb, { yaw: yaw ?? sc.yaw });
  if (thumb.close) thumb.close();
  buildHotspots(id);
  fetchFull(id).then(decode).then((img) => {
    if (token !== loadToken) { if (img.close) img.close(); return; }
    viewer.setImage(img, { keepView: true });
    if (img.close) img.close();
    $('#loading').hidden = true;
    // Warm neighbors so walking feels instant.
    for (const l of sc.links) { fetchBlob(panoUrl(l.to, 'thumb')).catch(() => {}); fetchFull(l.to).catch(() => {}); }
  }).catch(() => { $('#loading').hidden = true; });
}

// ---------------------------------------------------------------- icons
const ICON = {
  arrow: '<svg viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
  glint: '<svg viewBox="0 0 32 32"><path d="M16 1 L18.4 13.6 L31 16 L18.4 18.4 L16 31 L13.6 18.4 L1 16 L13.6 13.6 Z" fill="#fff8e1"/><circle cx="16" cy="16" r="3.2" fill="#fff"/></svg>',
  figure: (master) => `<svg viewBox="0 0 70 110"><defs><linearGradient id="g${master ? 'm' : 's'}" gradientUnits="userSpaceOnUse" x1="0" y1="8" x2="0" y2="108"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".4" stop-color="${master ? '#ffe0a8' : '#d4efff'}" stop-opacity=".85"/><stop offset="1" stop-color="${master ? '#ffb055' : '#7fb8ff'}" stop-opacity="0"/></linearGradient></defs>
    <ellipse cx="35" cy="60" rx="34" ry="52" fill="${master ? '#ffc870' : '#9fd2ff'}" opacity=".16"/>
    <g fill="url(#g${master ? 'm' : 's'})"><circle cx="35" cy="22" r="11.5"/><path d="M33 34h4v4h-4z"/><path d="M12 106 C11 72 15 44 35 38 C55 44 59 72 58 106 Q52 98 46 106 Q40 98 35 106 Q30 98 24 106 Q18 98 12 106 Z"/></g>
    ${master ? '<rect x="22" y="8" width="26" height="6" rx="2" fill="#ffe2ae" opacity=".9"/><circle cx="58" cy="70" r="6" fill="#fff2c4"/><circle cx="58" cy="70" r="12" fill="#ffcf7a" opacity=".35"/>' : ''}</svg>`,
  lantern: (on) => `<svg viewBox="0 0 16 20" class="${on ? '' : 'off'}"><path d="M5 3h6M6 3V1.5h4V3M3.5 6h9l-1 11h-7z" fill="none" stroke="#d1a954" stroke-width="1.3"/><path d="M5 7.5h6l-.8 8.2H5.8z" fill="${on ? '#ffcf6a' : '#555'}"/>${on ? '<circle cx="8" cy="11.5" r="5" fill="#ffcf6a" opacity=".25"/>' : ''}</svg>`,
};

// ---------------------------------------------------------------- hotspots
let hotspots = [];
function hs(kind, u, v, label, onClick, extra = '') {
  const b = document.createElement('button');
  b.className = `hs hs-${kind}`;
  b.setAttribute('aria-label', label);
  b.innerHTML = extra;
  b.addEventListener('click', (e) => { e.stopPropagation(); if (!dragGuard()) onClick(); });
  b.addEventListener('pointerdown', (e) => e.stopPropagation());
  $('#hotspots').append(b);
  hotspots.push({ el: b, u, v });
  return b;
}
let lastDrag = 0;
const dragGuard = () => performance.now() - lastDrag < 150;

function buildHotspots(id) {
  $('#hotspots').innerHTML = '';
  hotspots = [];
  const sc = SCENES[id];
  for (const l of sc.links) hs('link', l.u, l.v, l.label, () => go(l.to, l.u), `${ICON.arrow}<span class="tip">${l.label}</span>`);
  for (const i of sc.info) {
    const read = S.info.includes(i.id);
    hs('info', i.u, i.v, `Archive card: ${i.title}`, () => openInfo(i), `${read ? '✓' : 'i'}<span class="tip">${i.title}</span>`).classList.toggle('read', read);
  }
  if (sc.artifact && !S.artifacts.includes(sc.artifact.id)) {
    hs('glint', sc.artifact.u, sc.artifact.v, 'Something glints here', () => pickUp(sc.artifact.id), ICON.glint);
  }
  if (sc.spirit && spiritState(sc.spirit) !== 'freed' && S.phase !== 'intro' && !(S.phase === 'train' && sc.spirit !== 'foreman')) {
    const sp = SPIRITS[sc.spirit];
    const ready = S.artifacts.includes(sp.artifact);
    const b = hs('spirit', sp.u, sp.v, `${sp.name}, an echo from ${sp.era}`, () => talkSpirit(sc.spirit),
      ICON.figure(false) + `<span class="tip">${sp.name} · ${sp.era}</span>`);
    if (spiritState(sc.spirit) === 'unmet' || ready) b.insertAdjacentHTML('beforeend', `<span class="badge">${ready ? '!' : '?'}</span>`);
  }
  if (sc.stationmaster && (S.phase === 'intro' || S.phase === 'finale')) {
    const b = hs('spirit', sc.stationmaster.u, sc.stationmaster.v, 'The Stationmaster', talkMaster,
      ICON.figure(true) + '<span class="tip">The Stationmaster</span><span class="badge">!</span>');
    b.classList.add('master');
  }
  positionHotspots();
}

function positionHotspots() {
  const W = viewer.cssW, H = viewer.cssH;
  for (const h of hotspots) {
    const p = viewer.project(h.u, h.v);
    const vis = p && p.x > -80 && p.x < W + 80 && p.y > -120 && p.y < H + 120;
    if (!vis) { if (!h.hidden) { h.el.style.visibility = 'hidden'; h.el.tabIndex = -1; h.hidden = true; } continue; }
    if (h.hidden) { h.el.style.visibility = ''; h.el.tabIndex = 0; h.hidden = false; }
    h.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
  }
}
viewer.onFrame = positionHotspots;
$('#pano').addEventListener('pointermove', (e) => { if (e.buttons) lastDrag = performance.now(); });

// ---------------------------------------------------------------- navigation
let busy = false;
async function go(to, fromU, { instant = false } = {}) {
  if (busy || to === S.scene) return;
  busy = true;
  sound.step();
  const prev = S.scene;
  if (!instant && fromU != null) viewer.lookAt(fromU, { duration: 420, fov: viewer.fov * 0.72 });
  $('#fade').classList.add('on');
  await wait(reducedMotion ? 0 : 380);
  S.scene = to;
  if (!S.visited.includes(to)) S.visited.push(to);
  // Face away from the way we came in, as if we had just walked through.
  const back = SCENES[to].links.find((l) => l.to === prev);
  const yaw = back ? viewer.yawFor((back.u + 0.5) % 1) : undefined;
  viewer.fov = viewer.defaultFov();
  await showScene(to, { yaw });
  updateSceneLabel();
  $('#fade').classList.remove('on');
  busy = false;
  save();
  onArrive(to);
}

function updateSceneLabel() {
  const sc = SCENES[S.scene];
  $('#scene-title').textContent = sc.title;
  $('#scene-caption').textContent = sc.caption;
}

function onArrive(id) {
  if (S.phase === 'train' && id === 'tracks') finishTrain(true);
  if (S.phase === 'play' && id === 'plaza' && freedCount() === Object.keys(SPIRITS).length) startFinaleHint();
}

// ---------------------------------------------------------------- HUD
function renderHud() {
  $('#score').textContent = S.score;
  $('#lanterns').innerHTML = Array.from({ length: MAX_LANTERNS }, (_, i) => ICON.lantern(i < S.lanterns)).join('');
  $('#lanterns').setAttribute('aria-label', `${S.lanterns} of ${MAX_LANTERNS} lanterns`);
  $('#freed').textContent = `${freedCount()}/${Object.keys(SPIRITS).length}`;
}
function addScore(n, why) {
  S.score = Math.max(0, S.score + n);
  renderHud();
  if (why) toast(`${why} <b>${n > 0 ? '+' : ''}${n}</b>`);
  save();
}
function toast(html, ms = 2600) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = html;
  $('#toasts').append(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 350); }, ms);
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- modal helpers
const MODALS = ['#dialog', '#card', '#journal', '#map', '#help', '#about'];
let lastFocus = null;
function openModal(sel) {
  lastFocus = document.activeElement;
  $(sel).hidden = false;
  const f = $(sel).querySelector('button, a[href]');
  if (f) setTimeout(() => f.focus({ preventScroll: true }), 30);
}
function closeModal(sel) {
  $(sel).hidden = true;
  if (lastFocus && lastFocus.focus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
}
const anyModal = () => MODALS.some((m) => !$(m).hidden);
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closeModal('#' + b.closest('section').id)));

// Trap Tab within an open dialog.
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab') return;
  const open = MODALS.map((m) => $(m)).find((m) => !m.hidden);
  if (!open) return;
  const f = [...open.querySelectorAll('button:not([disabled]), a[href]')];
  if (!f.length) return;
  const i = f.indexOf(document.activeElement);
  if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); }
  else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
});

// ---------------------------------------------------------------- dialogue
function say({ name, era = '', text, kind = 'spirit', actions }) {
  const d = $('#dialog');
  d.className = `panel ${kind}`;
  $('#dlg-name').textContent = name;
  $('#dlg-era').textContent = era;
  $('#dlg-text').textContent = text;
  const box = $('#dlg-actions');
  box.innerHTML = '';
  box.className = 'actions' + (actions.some((a) => a.option) ? ' stack' : '');
  return new Promise((resolve) => {
    actions.forEach((a, i) => {
      const b = document.createElement('button');
      b.className = 'btn ' + (a.option ? 'option' : (a.primary ? 'primary' : 'ghost'));
      b.innerHTML = a.option ? `<span class="letter">${'ABC'[i]}</span><span></span>` : '';
      (a.option ? b.lastChild : b).textContent = a.label;
      b.addEventListener('click', () => { sound.click(); resolve({ value: a.value ?? i, el: b }); });
      box.append(b);
    });
    if (d.hidden) openModal('#dialog'); else box.firstChild?.focus({ preventScroll: true });
  });
}
function endTalk() {
  closeModal('#dialog');
  timeSlip(false);
}
function timeSlip(on) {
  sound.timeslip(on);
  viewer.sepiaTarget = on ? 0.85 : 0;
  document.body.classList.toggle('timeslip', on);
}

async function talkMaster() {
  if (busy) return;
  const sm = SCENES.plaza.stationmaster;
  viewer.lookAt(sm.u, { duration: 500 });
  timeSlip(true);
  sound.echo();
  if (S.phase === 'intro') {
    const lines = STORY.intro;
    for (let i = 0; i < lines.length; i++) {
      await say({ name: 'The Stationmaster', era: 'Since 1906', kind: 'master', text: lines[i],
        actions: [{ label: i === lines.length - 1 ? 'I’m on it' : 'Continue', primary: true }] });
    }
    endTalk();
    startTrain();
  } else if (S.phase === 'finale') {
    for (let i = 0; i < STORY.finale.length; i++) {
      await say({ name: 'The Stationmaster', era: 'Since 1906', kind: 'master', text: STORY.finale[i],
        actions: [{ label: i === STORY.finale.length - 1 ? 'Finish the journey' : 'Continue', primary: true }] });
    }
    endTalk();
    endGame(true);
  }
}

async function talkSpirit(id) {
  if (busy) return;
  const sp = SPIRITS[id];
  viewer.lookAt(sp.u, { duration: 450 });
  timeSlip(true);
  sound.echo();
  const head = { name: sp.name, era: `An echo from ${sp.era}`, kind: 'spirit' };
  const has = S.artifacts.includes(sp.artifact);
  if (spiritState(id) === 'unmet') {
    S.spirits[id] = 'seeking';
    save();
    renderJournalDot(true);
    if (!has) {
      await say({ ...head, text: sp.intro, actions: [{ label: 'I’ll find it', primary: true }] });
      toast(`New lead: find the <b>${ARTIFACTS[sp.artifact].name.toLowerCase()}</b>`);
      endTalk(); buildHotspots(S.scene); return;
    }
    await say({ ...head, text: sp.intro, actions: [{ label: `I think I found it: ${ARTIFACTS[sp.artifact].name.toLowerCase()}`, primary: true }] });
  } else if (!has) {
    await say({ ...head, text: sp.waiting, actions: [{ label: 'Still looking', primary: true }] });
    endTalk(); return;
  } else {
    await say({ ...head, text: `My ${ARTIFACTS[sp.artifact].name.toLowerCase()}! You found it.`, actions: [{ label: 'Here you go', primary: true }] });
  }
  // Quiz
  await say({ ...head, text: `Before I go, tell me you know my station’s story. ${sp.question}`,
    actions: [{ label: 'Let me answer', primary: true }] });
  let solved = false;
  while (!solved) {
    const { value, el } = await say({ ...head, text: sp.question, actions: sp.options.map((o, i) => ({ label: o, option: true, value: i })) });
    if (value === sp.answer) {
      el.classList.add('right');
      solved = true;
    } else {
      el.classList.add('wrong');
      el.disabled = true;
      sound.wrong();
      S.attempts[id] = (S.attempts[id] || 0) + 1;
      S.lanterns -= 1;
      renderHud(); save();
      await wait(500);
      if (S.lanterns <= 0) { endTalk(); return gameOver(); }
      await say({ ...head, text: 'No… that isn’t how I remember it. Read the archive cards around the station, then try again.',
        actions: [{ label: 'Try again', primary: true }, { label: 'Look around first', value: 'leave' }] })
        .then(({ value: v }) => { if (v === 'leave') solved = 'leave'; });
      if (solved === 'leave') { endTalk(); return; }
    }
  }
  sound.freed();
  S.spirits[id] = 'freed';
  const first = !S.attempts[id];
  addScore(first ? SCORE.spiritFirstTry : SCORE.spiritRetry, `${sp.name} is at rest`);
  if (S.lanterns < MAX_LANTERNS) { S.lanterns += 1; renderHud(); }
  await say({ ...head, text: sp.farewell, actions: [{ label: 'Rest well', primary: true }] });
  endTalk();
  document.body.classList.add('flash');
  $('#fade').classList.add('on');
  await wait(reducedMotion ? 0 : 260);
  $('#fade').classList.remove('on');
  setTimeout(() => document.body.classList.remove('flash'), 400);
  buildHotspots(S.scene);
  save();
  const nFreed = freedCount(), nAll = Object.keys(SPIRITS).length;
  if (nFreed >= 1) mark('first spirit freed');
  if (nFreed >= Math.ceil(nAll / 2)) mark('halfway');
  if (nFreed === nAll) { mark('all spirits freed'); startFinaleHint(); }
}

function startFinaleHint() {
  if (S.phase === 'finale' || S.phase === 'done') return;
  S.phase = 'finale';
  save();
  toast(STORY.finaleReady, 5000);
  buildHotspots(S.scene);
}

// ---------------------------------------------------------------- items & cards
function pickUp(id) {
  if (S.artifacts.includes(id)) return;
  S.artifacts.push(id);
  sound.found();
  const owner = Object.entries(SPIRITS).find(([, s]) => s.artifact === id);
  const met = owner && spiritState(owner[0]) !== 'unmet';
  addScore(SCORE.artifact);
  showCard({ kicker: 'Found object', title: ARTIFACTS[id].name, text: ARTIFACTS[id].note + (met ? ` This belongs to ${owner[1].name.replace(/^The /, 'the ')}.` : ' Someone in the station must be missing this.') });
  buildHotspots(S.scene);
  renderJournalDot(true);
}
function openInfo(i) {
  const first = !S.info.includes(i.id);
  sound.info();
  if (first) { S.info.push(i.id); addScore(SCORE.info); renderJournalDot(true); }
  showCard({ kicker: `Archive card · ${S.info.length}/${TOTAL_INFO}`, title: i.title, text: i.text });
  buildHotspots(S.scene);
}
function showCard({ kicker, title, text }) {
  $('#card-kicker').textContent = kicker;
  $('#card-title').textContent = title;
  $('#card-text').textContent = text;
  openModal('#card');
}
$('#card-close').addEventListener('click', () => closeModal('#card'));

// ---------------------------------------------------------------- train timer
let trainTimer = null;
function startTrain() {
  S.phase = 'train';
  S.trainLeft = S.trainLeft || TRAIN_SECONDS;
  save();
  sound.whistle(0.9);
  $('#timer').hidden = false;
  tickTrain();
  clearInterval(trainTimer);
  trainTimer = setInterval(() => {
    if (anyModal() || tourOpen() || document.hidden) return;
    S.trainLeft -= 1;
    tickTrain();
    if (S.trainLeft <= 10 && S.trainLeft > 0) sound.tick();
    if (S.trainLeft <= 0) finishTrain(false);
  }, 1000);
  buildHotspots(S.scene);
  const toLot = SCENES[S.scene].links.find((l) => l.to === 'west-lot' || l.to === 'tracks');
  if (toLot) viewer.lookAt(toLot.u, { duration: 900 });
  toast('Find the tracks. Try the <b>station lot</b>.', 4000);
}
function tickTrain() {
  const t = Math.max(0, S.trainLeft);
  $('#timer-val').textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  $('#timer').classList.toggle('urgent', t <= 15);
}
async function finishTrain(made) {
  if (S.phase !== 'train') return;
  clearInterval(trainTimer);
  $('#timer').hidden = true;
  S.phase = 'play';
  S.trainResult = made ? 'made' : 'missed';
  sound.whistle(1.8);
  if (made) addScore(SCORE.trainBase + Math.max(0, S.trainLeft), 'Made the train');
  save();
  if (S.scene === 'tracks') {
    timeSlip(true);
    await say({ name: 'At the tracks', kind: 'master', text: made ? STORY.trainMade : STORY.trainMissed, actions: [{ label: 'Look closer', primary: true }] });
    endTalk();
    buildHotspots(S.scene);
    viewer.lookAt(SPIRITS.foreman.u, { duration: 900 });
  } else {
    toast(STORY.trainMissed, 5000);
    buildHotspots(S.scene);
  }
}

// ---------------------------------------------------------------- game over / end
async function gameOver() {
  mark('lanterns out');
  sound.wrong();
  timeSlip(true);
  const { value } = await say({ name: 'The lanterns go dark', kind: 'master', text: STORY.gameOver,
    actions: [{ label: 'Relight one lantern (−100 points)', primary: true, value: 'relight' }, { label: 'Start over', value: 'restart' }] });
  endTalk();
  if (value === 'restart') return restart();
  S.lanterns = 1;
  addScore(-100, 'Lantern relit');
}

function endGame(complete) {
  mark(complete ? 'finished' : 'ended early');
  S.phase = 'done';
  S.endedAt = Date.now();
  save();
  clearInterval(trainTimer);
  MODALS.forEach((m) => { $(m).hidden = true; });
  timeSlip(false);
  const pct = restoredPct();
  $('#hud').hidden = true;
  $('#scene-label').hidden = true;
  $('#hotspots').innerHTML = '';
  hotspots = [];
  $('#end-kicker').textContent = complete ? 'Journey complete' : 'Journey ended';
  const allFreed = freedCount() === Object.keys(SPIRITS).length;
  $('#end-title').textContent = allFreed && pct < 60 ? 'Every echo is at rest' : pct >= 90 ? 'The depot remembers everything' : pct >= 60 ? 'The depot remembers' : pct >= 30 ? 'Some echoes linger' : 'The depot is still waiting';
  $('#end-pct').textContent = pct + '%';
  $('#end-score').textContent = S.score;
  $('#end-freed').textContent = `${freedCount()}/${Object.keys(SPIRITS).length}`;
  $('#end-cards').textContent = `${S.info.length}/${TOTAL_INFO}`;
  const mins = Math.max(1, Math.round((S.endedAt - S.startedAt) / 60000));
  $('#end-text').textContent = `You restored ${pct}% of Union Depot’s memory in about ${mins} minute${mins === 1 ? '' : 's'}. The real station still stands at 700 W. San Francisco Ave. in El Paso, more than a century after it opened.`;
  drawDepot(pct);
  $('#end-screen').hidden = false;
  sound.freed();
  $('#btn-again').focus();
}

// Stylized elevation of the depot; layers appear as more of it is restored.
function drawDepot(pct) {
  const svg = $('#depot');
  const brick = '#a9472d', trim = '#e9dcc2', dark = '#2a1d17', glass = '#f6d68b';
  const windows = (y, n, x0, dx, w = 14, h = 22) => Array.from({ length: n }, (_, i) =>
    `<rect x="${x0 + i * dx}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" ry="${w / 2}" />`).join('');
  svg.innerHTML = `
  <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b2a22"/><stop offset="1" stop-color="#16110e"/></linearGradient></defs>
  <rect width="400" height="220" fill="url(#sky)" rx="14"/>
  <g class="layer on"><path d="M20 196h360" stroke="#5a463a" stroke-width="2"/>
    <g fill="#3d2b22" stroke="#6b5345"><rect x="60" y="96" width="250" height="100"/><rect x="292" y="48" width="38" height="148"/></g></g>
  <g class="layer" data-t="15" fill="${brick}"><rect x="60" y="96" width="250" height="100"/><rect x="292" y="48" width="38" height="148"/><rect x="20" y="140" width="40" height="56"/></g>
  <g class="layer" data-t="30" fill="${trim}"><rect x="56" y="92" width="258" height="6"/><rect x="56" y="140" width="258" height="4"/><rect x="288" y="44" width="46" height="6"/><rect x="16" y="136" width="48" height="5"/></g>
  <g class="layer" data-t="45" fill="${glass}" opacity=".9">${windows(108, 8, 72, 28)}${windows(152, 8, 72, 28, 14, 30)}<rect x="304" y="66" width="14" height="22" rx="7"/><rect x="304" y="104" width="14" height="22" rx="7"/></g>
  <g class="layer" data-t="60" fill="${trim}"><rect x="120" y="160" width="110" height="4"/>${[130, 152, 196, 218].map((x) => `<rect x="${x}" y="164" width="5" height="32"/>`).join('')}<rect x="118" y="154" width="114" height="6"/></g>
  <g class="layer" data-t="75" fill="${brick}"><path d="M288 48 L311 6 L334 48 Z" fill="#7d3420"/><rect x="309" y="0" width="4" height="8" fill="${trim}"/></g>
  <g class="layer" data-t="90"><circle cx="311" cy="32" r="6" fill="${trim}"/><path d="M311 32v-4M311 32l3 2" stroke="${dark}" stroke-width="1.2"/>
    ${Array.from({ length: 16 }, (_, i) => `<circle cx="${30 + i * 23}" cy="${14 + (i * 37) % 30}" r="${(i % 3) * .4 + .6}" fill="#f3e8d4" opacity=".7"/>`).join('')}</g>`;
  const layers = [...svg.querySelectorAll('.layer[data-t]')];
  layers.forEach((l, i) => { if (pct >= +l.dataset.t) setTimeout(() => l.classList.add('on'), 400 + i * 450); });
}

// ---------------------------------------------------------------- journal & map
function renderJournalDot(on) { $('#btn-journal').classList.toggle('new', on); }
function openJournal() {
  renderJournalDot(false);
  $('#restore-bar').style.width = restoredPct() + '%';
  $('#restore-pct').textContent = restoredPct() + '%';
  $('#j-spirits').innerHTML = Object.entries(SPIRITS).map(([id, sp]) => {
    const st = spiritState(id);
    const label = st === 'freed' ? 'At rest' : st === 'seeking' ? (S.artifacts.includes(sp.artifact) ? 'Return item' : 'Seeking') : 'Not met';
    const txt = st === 'unmet' ? `An echo somewhere near ${SCENES[sp.scene].title}…` : `<b>${sp.name}</b> (${sp.era}) · ${SCENES[sp.scene].title}${st === 'seeking' && !S.artifacts.includes(sp.artifact) ? ` — “${sp.waiting}”` : ''}`;
    return `<li class="${st === 'unmet' ? 'locked' : st}"><span class="st">${label}</span><span>${txt}</span></li>`;
  }).join('');
  $('#j-items').innerHTML = Object.entries(ARTIFACTS).map(([id, a]) => S.artifacts.includes(id)
    ? `<li><span class="st">Found</span><span><b>${a.name}</b> — ${a.note}</span></li>`
    : `<li class="locked"><span class="st">Missing</span><span>???</span></li>`).join('');
  $('#j-cards-count').textContent = `${S.info.length}/${TOTAL_INFO}`;
  const all = Object.values(SCENES).flatMap((s) => s.info);
  const read = all.filter((i) => S.info.includes(i.id));
  $('#j-cards').innerHTML = read.length ? read.map((i) => `<li><button data-card="${i.id}">${i.title}</button></li>`).join('') : '<li class="locked">No cards yet. Look for the brass <b>i</b> markers.</li>';
  $('#j-cards').querySelectorAll('[data-card]').forEach((b) => b.addEventListener('click', () => {
    const i = all.find((x) => x.id === b.dataset.card);
    closeModal('#journal');
    showCard({ kicker: 'Archive card', title: i.title, text: i.text });
  }));
  $('#btn-finish').hidden = S.phase === 'intro';
  openModal('#journal');
}

function openMap() {
  const svg = $('#map-svg');
  const nodes = Object.entries(MAP).map(([id, [x, y]]) => {
    const visited = S.visited.includes(id);
    const here = id === S.scene;
    const spirit = Object.entries(SPIRITS).find(([sid, sp]) => sp.scene === id && spiritState(sid) === 'seeking');
    return `<g class="node ${visited ? 'visited' : 'locked'} ${here ? 'here' : ''}" data-id="${id}" ${visited && !here ? 'tabindex="0" role="button"' : ''} aria-label="${SCENES[id].title}${here ? ' (you are here)' : visited ? '' : ' (not visited yet)'}">
      <circle cx="${x}" cy="${y}" r="${here ? 3.4 : 2.6}"/>${spirit ? `<circle class="ghost" cx="${x + 3.4}" cy="${y - 3}" r="1.2"/>` : ''}
      <text x="${x}" y="${y + 6.2}" text-anchor="${x < 25 ? 'start' : x > 75 ? 'end' : 'middle'}" dx="${x < 25 ? -3 : x > 75 ? 3 : 0}">${visited ? SCENES[id].title : '?'}</text></g>`;
  }).join('');
  svg.innerHTML = `
    <path d="M0 90 L100 74" stroke="#6b5345" stroke-width="1.4" stroke-dasharray="2 1.4"/><path d="M0 95 L100 79" stroke="#6b5345" stroke-width="1.4" stroke-dasharray="2 1.4"/>
    <rect x="30" y="36" width="34" height="36" rx="1.5" fill="rgba(169,71,45,.25)" stroke="#a9472d" stroke-width=".7"/>
    <rect x="58" y="30" width="7" height="7" fill="#a9472d"/>
    <text x="47" y="34" text-anchor="middle" style="fill:#d1a954;font-size:3.4px;letter-spacing:.3px">UNION DEPOT</text>
    <text x="70" y="97" style="fill:#9c8b7a;font-size:2.8px">to the rail yard</text>
    ${nodes}`;
  svg.querySelectorAll('.node.visited:not(.here)').forEach((n) => {
    const travel = () => { closeModal('#map'); go(n.dataset.id); };
    n.addEventListener('click', travel);
    n.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); travel(); } });
  });
  openModal('#map');
}

// ---------------------------------------------------------------- controls
$('#btn-journal').addEventListener('click', () => { sound.click(); openJournal(); });
$('#btn-map').addEventListener('click', () => { sound.click(); openMap(); });
$('#btn-help').addEventListener('click', () => { sound.click(); openModal('#help'); });
$('#btn-tour').addEventListener('click', () => { closeModal('#help'); startTour(); });
$('#btn-about').addEventListener('click', (e) => { e.preventDefault(); openModal('#about'); });
const syncSoundBtn = () => { $('#btn-sound').setAttribute('aria-pressed', String(sound.muted)); $('#btn-sound').setAttribute('aria-label', sound.muted ? 'Unmute sound' : 'Mute sound'); };
$('#btn-sound').addEventListener('click', () => { sound.setMuted(!sound.muted); syncSoundBtn(); });
$('#btn-full').addEventListener('click', () => {
  const el = document.documentElement;
  if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  else (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el);
});
if (!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)) $('#btn-full').hidden = true;
$('#btn-finish').addEventListener('click', () => { closeModal('#journal'); endGame(false); });
$('#btn-restart').addEventListener('click', () => { if (confirm('Start over? Your progress will be lost.')) restart(); });
$('#btn-again').addEventListener('click', restart);

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    for (const m of ['#card', '#journal', '#map', '#help', '#about']) if (!$(m).hidden) { closeModal(m); return; }
  }
  if (e.target.closest('input, textarea')) return;
  if (!$('#title-screen').hidden || !$('#end-screen').hidden || anyModal() || tourOpen()) return;
  const k = e.key.toLowerCase();
  if (k === 'j') openJournal();
  if (k === 'm') openMap();
  if (k === 'h' || k === '?') openModal('#help');
});
document.addEventListener('visibilitychange', () => { if (document.hidden && $('#title-screen').hidden) save(); });

// ---------------------------------------------------------------- guided tour
const TOUR_KEY = 'eoud-tour-v1';
const tourSeen = () => { try { return localStorage.getItem(TOUR_KEY) === '1'; } catch { return true; } };
const tourOpen = () => !$('#tour').hidden;
// The visible hotspot of a kind in the current scene (closest to where the camera already looks).
function spotOf(kind, extra = '') {
  const list = hotspots.filter((h) => h.el.matches(`.hs-${kind}${extra}`));
  if (!list.length) return null;
  const cur = viewer.yaw / (2 * Math.PI) + 0.5;
  const dist = (u) => Math.min(Math.abs(u - cur), 1 - Math.abs(u - cur));
  return list.sort((a, b) => dist(a.u) - dist(b.u))[0];
}
function startTour() {
  if (tourOpen()) return Promise.resolve();
  const look = (h) => (h ? viewer.lookAt(h.u, { duration: 700, pitch: 0 }) : Promise.resolve());
  const link = spotOf('link'), info = spotOf('info'), ghost = spotOf('spirit', '.master') || spotOf('spirit');
  const steps = [
    { title: 'Look around', hand: true,
      text: 'Drag or swipe to turn your head. On a keyboard, use the <b>arrow keys</b>. Scroll or pinch to zoom.',
      before: () => viewer.lookAt((viewer.yaw / (2 * Math.PI) + 0.5 + 0.06) % 1, { duration: 1400 }) },
    { title: 'Walk through the depot', round: true, target: () => link && link.el, before: () => look(link),
      text: 'White arrows take you to the next spot. Twelve places, inside and out, all photographed at the real station.' },
    { title: 'Read the archive', round: true, target: () => info && info.el, before: () => look(info),
      text: 'Brass <b>i</b> markers open archive cards about the station’s history. They hold the answers the spirits will ask for.' },
    { title: 'Echoes and glints', target: () => ghost && ghost.el, before: () => look(ghost),
      text: 'Glowing figures are <b>echoes</b>: click to talk. Each lost something. Watch for a small <b>glint</b>, often near the floor, and bring it back.' },
    { title: 'Score, lanterns, echoes', target: () => $('.hud-left'),
      text: 'A wrong answer costs a <b>lantern</b>; freeing an echo gives one back. Your score decides how much of the depot is restored.' },
    { title: 'Journal and map', target: () => $('.hud-right'),
      text: 'The <b>journal</b> keeps your leads and every card you have read. The <b>map</b> takes you back to places you have visited. Help is here too.' },
    { title: 'All aboard', finish: S.phase === 'intro' ? 'Meet the Stationmaster' : 'Back to the game',
      text: 'About 15 minutes, saved as you go. You can replay this tour from Help at any time.' },
  ];
  return runTour(steps, { onClose: () => { try { localStorage.setItem(TOUR_KEY, '1'); } catch {} } });
}

// ---------------------------------------------------------------- start
async function begin(resume) {
  mark(resume ? 'continued' : 'started');
  sound.unlock();
  sound.startMusic();
  if (!resume) { S = freshState(); save(); }
  $('#title-screen').hidden = true;
  $('#hud').hidden = false;
  $('#scene-label').hidden = false;
  renderHud();
  await showScene(S.scene);
  updateSceneLabel();
  if (S.phase === 'intro') {
    await wait(reducedMotion ? 0 : 500);
    if (!tourSeen()) await startTour();
    talkMaster();
  } else if (S.phase === 'train') {
    startTrain();
  } else if (S.phase === 'finale') {
    toast(STORY.finaleReady, 4000);
  }
}
function restart() {
  localStorage.removeItem(SAVE_KEY);
  location.reload();
}

$('#btn-start').addEventListener('click', () => begin(false));
$('#btn-continue').addEventListener('click', () => begin(true));
syncSoundBtn();

(async function boot() {
  if (DEBUG) Object.assign(window, { viewer, S: () => S, go, SCENES, pickUp, talkSpirit, talkMaster, endGame, sound, startTour, buildHotspots, startTrain, showScene, updateSceneLabel, renderHud, openJournal, timeSlip });
  const saved = load();
  if (saved && saved.phase !== 'done') { S = saved; $('#btn-continue').hidden = false; $('#btn-start').textContent = 'New game'; }
  // Loading screen while the title backdrop (the plaza panorama) downloads.
  const first = fetchBlob(panoUrl('plaza', '4k'));
  runIntro(first).then(() => $('#btn-continue').hidden ? $('#btn-start').focus() : $('#btn-continue').focus());
  try {
    const img = await decode(await first);
    if ($('#title-screen').hidden) return;
    viewer.setImage(img, { yaw: SCENES.plaza.yaw });
  } catch {}
  if (!reducedMotion) {
    const spin = () => { if (!$('#title-screen').hidden) { viewer.yaw += 0.0007; viewer.dirty = true; requestAnimationFrame(spin); } };
    spin();
  }
})();
