// Shared capture helpers: drive the real game in headless Chromium, one frame at a time.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

export const FPS = 30;
export const W = 1920, H = 1080;
export const OUT = path.resolve('out/shots');

export async function open(url = 'http://127.0.0.1:8787/?debug&q=8k') {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => {
    try {
      sessionStorage.setItem('eoud-intro-v1', '1');   // no loading screen
      localStorage.setItem('eoud-tour-v1', '1');      // no guided tour
      localStorage.setItem('eoud-muted', '1');
    } catch {}
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('PAGE ERROR', e.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: `
    * { cursor: none !important; }
    .cine #hud, .cine #scene-label, .cine #toasts, .cine #loading { display: none !important; }
    .cine-nohs #hotspots { display: none !important; }
    .cine-only-spirit #hotspots .hs:not(.hs-spirit) { display: none !important; }
    #loading { display: none !important; }
  ` });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Animation.enable');
  return { browser, page, cdp };
}

/** Wait until the viewer has drawn the latest camera state. */
export const settle = (page) => page.evaluate(() => new Promise((r) => { viewer.dirty = true; requestAnimationFrame(() => requestAnimationFrame(r)); }));

export async function waitFullRes(page) {
  await page.waitForFunction(() => document.querySelector('#loading').hidden, null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(400);
}

/**
 * Capture `frames` frames into out/shots/<name>/, calling `step(i, t)` in the page before each one
 * (t goes 0..1). `step` is a function source string evaluated in the page.
 */
export async function shot(page, name, frames, stepSrc, { ease = true } = {}) {
  const dir = path.join(OUT, name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const t0 = Date.now();
  for (let i = 0; i < frames; i++) {
    let t = frames > 1 ? i / (frames - 1) : 0;
    if (ease) t = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    await page.evaluate(({ src, i, t }) => { (0, eval)(`(${src})`)(i, t); }, { src: stepSrc, i, t });
    await settle(page);
    await page.screenshot({ path: path.join(dir, String(i).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 93 });
  }
  const dt = (Date.now() - t0) / frames;
  console.log(`${name}: ${frames} frames, ${dt.toFixed(0)} ms/frame`);
  return dt;
}

/** Slow CSS animations so they look right at the capture speed. */
export async function matchAnimSpeed(cdp, msPerFrame) {
  const rate = Math.max(0.02, Math.min(1, (1000 / FPS) / msPerFrame));
  await cdp.send('Animation.setPlaybackRate', { playbackRate: rate });
  return rate;
}
