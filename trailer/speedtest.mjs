import { open, shot, waitFullRes } from './lib.mjs';

const { browser, page } = await open();
await page.evaluate(() => { document.querySelector('#btn-start').click(); });
await page.waitForTimeout(1500);
await page.evaluate(() => { document.querySelector('#dialog').hidden = true; document.body.classList.add('cine', 'cine-nohs'); viewer.sepiaTarget = 0; viewer.sepia = 0; document.body.classList.remove('timeslip'); });
await waitFullRes(page);
const info = await page.evaluate(() => ({ maxTex: viewer.maxTex, halfH: viewer.halfH }));
console.log(info);
await shot(page, '_speed', 20, `(i, t) => { viewer.yaw = viewer.yawFor(0.02 + 0.1 * t); viewer.fov = 0.9; }`);
await browser.close();
