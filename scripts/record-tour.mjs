/*
 * Records the 1-minute tour (public/tour/tour.mp4) with the bundled example character.
 *
 * Needs: the local Supabase stack running, `.env.local` pointing at it with TOUR_USERNAME and
 * TOUR_PASSWORD (a local-only login in a local party; see supabase/README.md), `npm run dev`
 * running, and Google Chrome installed. No real player data is used.
 *
 *   node scripts/record-tour.mjs            record public/tour/tour.mp4 and poster.jpg
 *   node scripts/record-tour.mjs --frames   no video: a screenshot per step, for checking
 *
 * Chrome records the tab itself (tab capture + MediaRecorder) and writes H.264 MP4, so iPhones play
 * it and no ffmpeg is needed. Captions come from src/lib/data/tour.json, which the app also shows
 * as text under the video.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const env = Object.fromEntries(
  readFileSync(join(root, '.env.local'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => /^\w+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
);
if (!/127\.0\.0\.1|localhost/.test(env.VITE_SUPABASE_URL ?? '')) throw new Error('.env.local must point at the local stack.');
if (!env.TOUR_USERNAME || !env.TOUR_PASSWORD) throw new Error('Add TOUR_USERNAME and TOUR_PASSWORD to .env.local.');

const URL = process.env.TOUR_URL ?? 'http://localhost:5173/saltmarsh/';
const FRAMES = process.argv.includes('--frames');
const out = join(root, 'public', 'tour');
const framesDir = process.env.TOUR_FRAMES ?? join(root, '.tour-frames');
const captions = Object.fromEntries(JSON.parse(readFileSync(join(root, 'src/lib/data/tour.json'), 'utf8')).map((s) => [s.id, s.text]));

// Start from the untouched example: remove whatever the last recording saved for the tour login.
execFileSync('docker', [
  'exec', 'supabase_db_turnwise', 'psql', '-U', 'postgres', '-c',
  `delete from public.characters where owner = (select id from auth.users where email = '${env.TOUR_USERNAME}@players.invalid');`,
]);

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--auto-accept-this-tab-capture'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, colorScheme: 'dark' });
const page = await context.newPage();
// The tour card would show on a new device; this recording is the tour.
await page.addInitScript(() => localStorage.setItem('turnwise.v2.tourSeen', '1'));
await page.goto(URL);

await page.getByLabel('Username').fill(env.TOUR_USERNAME);
await page.getByLabel('Password').fill(env.TOUR_PASSWORD);
await page.getByRole('button', { name: 'Sign in' }).click();
await page.getByRole('button', { name: 'Keep as mine' }).click();
await page.waitForTimeout(800);

// The caption band and tap dots live in a popover, which sits in the top layer: above open dialogs too.
await page.evaluate(() => {
  const layer = document.createElement('div');
  layer.id = 'tour-layer';
  layer.popover = 'manual';
  layer.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;margin:0;padding:0;border:0;background:transparent;pointer-events:none;overflow:hidden';
  layer.innerHTML =
    '<div id="tour-cap" style="position:absolute;left:10px;right:10px;top:10px;padding:10px 14px;border-radius:12px;background:rgba(10,14,20,.88);color:#fff;font:600 17px/1.35 system-ui,sans-serif;text-align:center;box-shadow:0 4px 18px rgba(0,0,0,.4);transition:opacity .25s"></div>';
  document.body.append(layer);
  const raise = () => {
    layer.hidePopover();
    layer.showPopover();
  };
  raise();
  new MutationObserver(() => raise()).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
  document.addEventListener(
    'pointerdown',
    (e) => {
      const dot = document.createElement('div');
      dot.style.cssText = `position:absolute;left:${e.clientX - 22}px;top:${e.clientY - 22}px;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.35);border:2px solid rgba(255,255,255,.85);transition:transform .45s,opacity .45s`;
      layer.append(dot);
      requestAnimationFrame(() => {
        dot.style.transform = 'scale(1.6)';
        dot.style.opacity = '0';
      });
      setTimeout(() => dot.remove(), 600);
    },
    true,
  );
  window.tourCaption = (text) => {
    const cap = document.getElementById('tour-cap');
    cap.style.opacity = '0';
    setTimeout(() => {
      cap.textContent = text;
      cap.style.opacity = text ? '1' : '0';
    }, 250);
  };
});

if (FRAMES) mkdirSync(framesDir, { recursive: true });
let shot = 0;
const wait = (ms) => page.waitForTimeout(ms);
const caption = async (id) => {
  await page.evaluate((t) => window.tourCaption(t), captions[id] ?? '');
  await wait(400);
};
const frame = async (name) => {
  if (FRAMES) await page.screenshot({ path: join(framesDir, `${String(++shot).padStart(2, '0')}-${name}.png`) });
};
/** A tap where a viewer can see it: the tap dot, then a pause. */
const tap = async (locator, pause = 900) => {
  await locator.scrollIntoViewIfNeeded();
  await wait(250);
  await locator.click();
  await wait(pause);
};
const button = (name, exact = true) => page.getByRole('button', { name, exact });
const dialog = () => page.locator('dialog[open]');

// Recording: the page asks for its own tab, which the launch flag accepts. A click gives the user gesture it needs.
if (!FRAMES) {
  await page.evaluate(() => {
    const go = document.createElement('button');
    go.id = 'tour-go';
    go.style.cssText = 'position:fixed;left:0;bottom:0;width:4px;height:4px;opacity:0;z-index:2147483647';
    go.onclick = async () => {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30, width: 780, height: 1688 },
        audio: false,
        preferCurrentTab: true,
      });
      const rec = new MediaRecorder(stream, { mimeType: 'video/mp4;codecs=avc1.4d002a', videoBitsPerSecond: 900_000 });
      const parts = [];
      rec.ondataavailable = (e) => parts.push(e.data);
      window.tourDone = new Promise((resolve) => {
        rec.onstop = async () => {
          const buf = new Uint8Array(await new Blob(parts, { type: 'video/mp4' }).arrayBuffer());
          let s = '';
          for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
          resolve(btoa(s));
        };
      });
      rec.start(1000);
      window.tourRec = rec;
      go.remove();
    };
    document.body.append(go);
  });
  await page.click('#tour-go');
  await page.waitForFunction(() => window.tourRec);
  await wait(500);
}

/* ---------- the tour ---------- */

await caption('hello');
await frame('hello');
if (!FRAMES) {
  await wait(400);
  mkdirSync(out, { recursive: true });
  await page.screenshot({ path: join(out, 'poster.jpg'), type: 'jpeg', quality: 70, scale: 'css' });
}
await wait(3500);

await caption('hp');
await tap(page.getByLabel('Hit point amount'), 300);
await page.getByLabel('Hit point amount').pressSequentially('7', { delay: 120 });
await tap(button('Damage'), 1500);
await frame('damage');
await page.getByLabel('Hit point amount').pressSequentially('4', { delay: 120 });
await tap(button('Heal'), 1500);

await caption('combat');
await tap(button('Start combat'), 2600);
await frame('combat');

await caption('menu');
await tap(page.getByRole('button', { name: /^Action: / }), 1800);
await frame('menu');
if (FRAMES) console.log('ACTION MENU:\n' + (await dialog().innerText()));
await caption('cast');
await tap(dialog().getByText('Cast a spell'), 1200);
if (FRAMES) console.log('SPELLS:\n' + (await dialog().innerText()));
await tap(dialog().getByRole('button', { name: /Magic Missile/ }).first(), 1200);
if (await dialog().count()) {
  await frame('cast-dialog');
  if (FRAMES) console.log('CAST DIALOG:\n' + (await dialog().innerText()));
  await tap(dialog().getByRole('button').filter({ hasText: /1st/ }).first(), 2200);
}
await frame('cast');

await caption('undo');
await wait(1200);
await tap(button('Undo'), 2200);

await caption('round');
await tap(page.getByRole('button', { name: /Next round/ }), 2200);
await frame('round');
await tap(page.getByRole('button', { name: /End combat/ }), 900);

await caption('pips');
const pip = page.getByRole('button', { name: /slot: spend one/ }).first();
await tap(pip, 1200);
await tap(page.getByRole('button', { name: /slot: restore one/ }).last(), 1800);
await frame('pips');

await caption('spells');
await tap(page.getByRole('tab', { name: 'Spellbook' }), 1500);
await page.mouse.wheel(0, 500);
await wait(1500);
await frame('spells');

await caption('items');
await tap(page.getByRole('tab', { name: 'Inventory' }), 1800);
await frame('items');
await tap(button('Group'), 2600);
await frame('group');
await tap(button('Mine'), 600);

await caption('rest');
await tap(button('Short rest'), 1500);
await frame('rest');
if (FRAMES) console.log('SHORT REST:\n' + (await dialog().innerText()));
await tap(dialog().getByRole('button', { name: 'Cancel' }), 1200);

await caption('journal');
await page.evaluate(() => window.scrollTo({ top: 0 }));
await tap(page.getByRole('tab', { name: 'Journal' }), 1500);
await tap(button('New entry'), 2000);
await frame('journal');
await tap(dialog().getByRole('button', { name: 'Cancel' }), 1000);

await caption('sheet');
await tap(page.getByRole('tab', { name: 'Sheet' }), 2000);
await frame('sheet');
await tap(button('Level up'), 2600);
await frame('levelup');
await tap(dialog().getByRole('button', { name: 'Cancel' }), 800);

await caption('edit');
await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
await wait(600);
await tap(button('Edit'), 2200);
await frame('edit');
await tap(page.getByRole('tab', { name: 'Actions' }), 2600);
await page.evaluate(() => window.tourCaption(''));
await wait(800);

/* ---------- save ---------- */

if (!FRAMES) {
  await page.evaluate(() => window.tourRec.stop());
  const b64 = await page.evaluate(() => window.tourDone);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'tour.mp4'), Buffer.from(b64, 'base64'));
  console.log(`tour.mp4: ${(Buffer.from(b64, 'base64').length / 1e6).toFixed(2)} MB`);
} else console.log(`Frames in ${framesDir}`);
await browser.close();
