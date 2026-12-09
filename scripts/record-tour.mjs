/*
 * Records the tour (public/tour/tour.mp4 and poster.jpg) with the bundled example character, and writes
 * each scene's start time into src/lib/data/tour.json for the dialog's "Jump to a part" list.
 *
 * Needs: the local Supabase stack running, `.env.local` pointing at it with TOUR_USERNAME and
 * TOUR_PASSWORD (a local-only login in the local "Tour party"; see supabase/README.md), `npm run dev`
 * running, and Google Chrome installed. No real player data is used: the group items and the
 * history from "last session" are made up here, on the local stack only.
 *
 *   node scripts/record-tour.mjs            record the video, the poster and the scene times
 *   node scripts/record-tour.mjs --frames   no video: a screenshot per step, for checking
 *
 * Chrome records the tab itself (tab capture + MediaRecorder) and writes H.264 MP4, so iPhones play
 * it and no ffmpeg is needed. mp4-faststart.mjs then rewrites Chrome's fragmented file as an ordinary
 * MP4, so players can seek in it (the jump list and the scrub bar). The title and chapter cards, captions, spotlight and tap dots are drawn
 * by the page, in a popover above everything (open dialogs too).
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { faststart } from './mp4-faststart.mjs';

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
const tourFile = join(root, 'src/lib/data/tour.json');
const scenes = JSON.parse(readFileSync(tourFile, 'utf8'));
const scene = Object.fromEntries(scenes.map((s) => [s.id, s]));
const chapters = scenes.filter((s) => s.kind === 'chapter').map((s) => s.id);
const EMAIL = `${env.TOUR_USERNAME}@players.invalid`;

const sql = (q) => execFileSync('docker', ['exec', '-i', 'supabase_db_turnwise', 'psql', '-U', 'postgres', '-qtA', '-v', 'ON_ERROR_STOP=1'], { input: q }).toString().trim();
const lit = (s) => `'${String(s).replace(/'/g, "''")}'`;

/* ---------- a fresh start on the local stack ---------- */

// The untouched example character, its history gone, and the tour party's stash as the video expects it.
sql(`
  delete from public.characters where owner = (select id from auth.users where email = ${lit(EMAIL)});
  delete from public.character_history where owner = (select id from auth.users where email = ${lit(EMAIL)});
  delete from public.party_items where party_id = (select id from public.parties where name = 'Tour party');
  insert into public.party_items (party_id, name, qty, consumable, cost, description)
  select id, x.name, x.qty, x.consumable, x.cost, x.description from public.parties,
    (values ('Potion of Healing', 3, true, 'bonus', 'Regain 2d4+2 hit points.'),
            ('Rope, 50 ft', 1, false, 'free', 'Hempen.'),
            ('Rowboat', 1, false, 'free', 'Seats four, if they''re friendly.'),
            ('Smuggler''s map', 1, false, 'free', 'The caves under the old manor.')) as x(name, qty, consumable, cost, description)
  where parties.name = 'Tour party';
  update public.parties set copper = 4250 where name = 'Tour party';
  delete from public.party_history where party_id = (select id from public.parties where name = 'Tour party');
`);

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--auto-accept-this-tab-capture'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, colorScheme: 'dark' });
const page = await context.newPage();
await page.goto(URL);

await page.getByLabel('Username').fill(env.TOUR_USERNAME);
await page.getByLabel('Password').fill(env.TOUR_PASSWORD);
await page.getByRole('button', { name: 'Sign in' }).click();
await page.getByRole('button', { name: 'Keep as mine' }).click();
// Signing in offers the tour; this recording is the tour.
await page.getByRole('button', { name: 'Close', exact: true }).click();
// Its message goes before the recording starts.
await page.locator('.toast').waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
await page.waitForTimeout(500);

// "Last session", a month ago: made-up history for the character and the group, so the History tab has a story.
const characterId = await page.evaluate(() => JSON.parse(localStorage.getItem('turnwise.v2.characters') ?? '[]')[0]?.id);
if (!characterId) throw new Error('No character after sign-in.');
const lastGame = (h, m) => {
  const d = new Date(Date.now() - 32 * 864e5);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
};
const past = [
  [19, 2, 'journal', 'Added a journal entry: Session 6.', [['Journal', null, 'Session 6']]],
  [19, 48, 'combat', 'Took 9 damage. 17 / 26 HP.', [['Hit points', 26, 17]]],
  [19, 49, 'magic', 'Cast Shield (1st level).', [['1st-level slots left', 3, 2]]],
  [20, 31, 'magic', 'Cast Cure Wounds (1st level).', [['1st-level slots left', 2, 1], ['Hit points', 17, 26]]],
  [21, 10, 'items', 'Spent 15 gp.', [['Gold', 42, 27]]],
  [22, 5, 'rest', 'Long rest. Everything is back.', [['1st-level slots left', 1, 4]]],
];
sql(
  past
    .map(
      ([h, m, area, summary, ch], i) =>
        `insert into public.character_history (id, character_id, owner, at, area, summary, changes)
         select gen_random_uuid(), ${lit(characterId)}, id, ${lit(lastGame(h, m))}, ${lit(area)}, ${lit(summary)},
           ${lit(JSON.stringify(ch.map(([label, from, to]) => ({ label, from, to }))))}::jsonb
         from auth.users where email = ${lit(EMAIL)}; -- ${i}`,
    )
    .join('\n') +
    `
  insert into public.party_history (party_id, at, username, kind, item, changes)
  select id, ${lit(lastGame(20, 12))}, 'quill', 'add', 'Smuggler''s map', '{"qty":[null,1]}'::jsonb from public.parties where name = 'Tour party';
  insert into public.party_history (party_id, at, username, kind, item, changes)
  select id, ${lit(lastGame(21, 40))}, 'bramble', 'change', 'Rope, 50 ft', '{"qty":[2,1]}'::jsonb from public.parties where name = 'Tour party';
  insert into public.party_history (party_id, at, username, kind, changes)
  select id, ${lit(lastGame(21, 52))}, 'bramble', 'purse', '{"copper":[5750,4250]}'::jsonb from public.parties where name = 'Tour party';
`,
);

/* ---------- the overlay: cards, captions, spotlight, tap dots ---------- */

await page.evaluate(() => {
  const css = getComputedStyle(document.body);
  const v = (n) => css.getPropertyValue(n).trim();
  const accent = v('--accent') || '#e0a050';
  const accentInk = v('--accent-ink') || '#111';
  const bg = v('--bg') || '#111';
  const ink = v('--ink') || '#fff';
  const disp = getComputedStyle(document.documentElement).getPropertyValue('--disp') || 'Georgia, serif';
  const body = getComputedStyle(document.documentElement).getPropertyValue('--body') || 'system-ui, sans-serif';

  const style = document.createElement('style');
  style.textContent = `
    #tour-layer { position:fixed; inset:0; width:100%; height:100%; margin:0; padding:0; border:0; background:transparent; pointer-events:none; overflow:hidden; font-family:${body}; }
    #tour-cap { position:absolute; left:10px; right:10px; top:10px; padding:11px 14px 12px; border-radius:14px; background:rgba(8,12,18,.9);
      color:#fff; text-align:center; box-shadow:0 6px 22px rgba(0,0,0,.45); border:1px solid rgba(255,255,255,.12);
      opacity:0; transform:translateY(-8px); transition:opacity .28s, transform .28s; }
    #tour-cap.bottom { top:auto; bottom:14px; transform:translateY(8px); }
    #tour-cap.on { opacity:1; transform:none; }
    #tour-cap .h { font:700 19px/1.25 ${body}; }
    #tour-cap .d { margin-top:4px; font:500 15px/1.35 ${body}; color:rgba(255,255,255,.82); }
    #tour-cap .d:empty { display:none; }
    .tour-new { display:inline-block; margin-right:7px; padding:1px 8px 2px; border-radius:999px; background:${accent}; color:${accentInk};
      font:800 12px/1.4 ${body}; letter-spacing:.08em; vertical-align:2px; animation:tour-pop .5s ease-out; }
    @keyframes tour-pop { 0% { transform:scale(.4); opacity:0 } 70% { transform:scale(1.15) } 100% { transform:scale(1); opacity:1 } }
    #tour-spot { position:absolute; border-radius:12px; box-shadow:0 0 0 9999px rgba(0,0,0,.62); border:2px solid ${accent};
      opacity:0; transition:left .45s ease, top .45s ease, width .45s ease, height .45s ease, opacity .3s; }
    #tour-spot.on { opacity:1; }
    #tour-card { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14px;
      padding:36px; text-align:center; color:${ink}; opacity:0; transition:opacity .45s; }
    #tour-card.on { opacity:1; }
    #tour-card.full { background:radial-gradient(120% 70% at 50% 35%, color-mix(in srgb, ${accent} 30%, ${bg}) 0%, ${bg} 70%); }
    #tour-card.chapter { background:color-mix(in srgb, ${bg} 86%, transparent); backdrop-filter:blur(6px); }
    #tour-card .k { font:700 13px/1 ${body}; letter-spacing:.18em; text-transform:uppercase; color:${accent}; }
    #tour-card .t { font:700 40px/1.1 ${disp}; }
    #tour-card.chapter .t { font-size:44px; }
    #tour-card.end .t { font-size:30px; }
    #tour-card .x { font:500 19px/1.4 ${body}; opacity:.85; max-width:300px; }
    #tour-card .pills { display:flex; flex-wrap:wrap; justify-content:center; gap:8px; margin-top:6px; }
    #tour-card .pills span { padding:5px 12px; border-radius:999px; border:1px solid ${accent}; color:${ink}; font:600 14px/1.2 ${body}; }
    #tour-card .rule { width:64px; height:3px; border-radius:2px; background:${accent}; }
    #tour-card > * { animation:tour-rise .6s ease-out both; }
    #tour-card > *:nth-child(2) { animation-delay:.12s } #tour-card > *:nth-child(3) { animation-delay:.24s } #tour-card > *:nth-child(4) { animation-delay:.36s }
    @keyframes tour-rise { from { transform:translateY(14px); opacity:0 } to { transform:none; opacity:1 } }
    .tour-dot { position:absolute; width:44px; height:44px; border-radius:50%; background:rgba(255,255,255,.35); border:2px solid rgba(255,255,255,.85); transition:transform .45s, opacity .45s; }
  `;
  document.head.append(style);

  const layer = document.createElement('div');
  layer.id = 'tour-layer';
  layer.popover = 'manual';
  layer.innerHTML = '<div id="tour-spot"></div><div id="tour-cap"><div class="h"></div><div class="d"></div></div><div id="tour-card"></div>';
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
      dot.className = 'tour-dot';
      dot.style.left = `${e.clientX - 22}px`;
      dot.style.top = `${e.clientY - 22}px`;
      layer.append(dot);
      requestAnimationFrame(() => {
        dot.style.transform = 'scale(1.6)';
        dot.style.opacity = '0';
      });
      setTimeout(() => dot.remove(), 600);
    },
    true,
  );

  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  window.tourCaption = (s, where) => {
    const cap = document.getElementById('tour-cap');
    cap.classList.remove('on');
    setTimeout(() => {
      if (!s) return;
      cap.classList.toggle('bottom', where === 'bottom');
      cap.querySelector('.h').innerHTML = (s.new ? '<span class="tour-new">NEW</span>' : '') + esc(s.title);
      cap.querySelector('.d').textContent = s.text;
      cap.classList.add('on');
    }, 280);
  };
  window.tourCapAt = (where) => document.getElementById('tour-cap').classList.toggle('bottom', where === 'bottom');
  window.tourSpot = (r) => {
    const spot = document.getElementById('tour-spot');
    if (!r) return spot.classList.remove('on');
    Object.assign(spot.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
    spot.classList.add('on');
  };
  window.tourCard = (s, kind, label, pills) => {
    const card = document.getElementById('tour-card');
    if (!s) return card.classList.remove('on');
    card.className = kind === 'chapter' ? 'chapter' : `full ${kind}`;
    const emblem =
      '<svg width="92" height="92" viewBox="0 0 92 92" aria-hidden="true"><g fill="none" stroke="' + accent + '" stroke-width="5" stroke-linecap="round">' +
      '<path d="M14 78 L60 32"/><path d="M78 78 L32 32"/></g><g fill="' + accent + '"><rect x="61" y="4" width="11" height="34" rx="5.5" transform="rotate(45 66.5 21)"/>' +
      '<rect x="20" y="4" width="11" height="34" rx="5.5" transform="rotate(-45 25.5 21)"/></g></svg>';
    card.innerHTML =
      (kind === 'title' ? emblem : `<div class="k">${esc(label)}</div>`) +
      `<div class="t">${esc(s.title)}</div>` +
      (kind === 'chapter' ? '<div class="rule"></div>' : '') +
      `<div class="x">${esc(s.text)}</div>` +
      (pills ? `<div class="pills">${pills.map((p) => `<span>${esc(p)}</span>`).join('')}</div>` : '');
    requestAnimationFrame(() => card.classList.add('on'));
  };
});

if (FRAMES) mkdirSync(framesDir, { recursive: true });
let shot = 0;
const starts = {};
const wait = (ms) => page.waitForTimeout(ms);
const frame = async (name) => {
  if (FRAMES) await page.screenshot({ path: join(framesDir, `${String(++shot).padStart(2, '0')}-${name}.png`) });
};
/** Note where a scene starts in the video, for the dialog's jump list. */
const mark = async (id) => {
  if (!FRAMES) starts[id] = await page.evaluate(() => Math.max(0, (performance.now() - window.tourT0) / 1000 - 0.3));
};
const caption = async (id, where = 'top') => {
  await mark(id);
  await page.evaluate(([s, w]) => window.tourCaption(s, w), [scene[id], where]);
  await wait(350);
};
const uncaption = () => page.evaluate(() => window.tourCaption(null));
/** Light up one thing on screen (scrolled into view first), dimming the rest. */
const spot = async (locator, pad = 6) => {
  await locator.scrollIntoViewIfNeeded();
  await wait(150);
  const b = await locator.boundingBox();
  if (b) await page.evaluate((r) => window.tourSpot(r), { x: b.x - pad, y: b.y - pad, w: b.width + pad * 2, h: b.height + pad * 2 });
  await wait(400);
};
/** Scroll the tab's content up under the caption. */
const toPanel = async (gap = 140) => {
  await page.evaluate((g) => {
    const el = document.querySelector('[role="tablist"]');
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - g, behavior: 'smooth' });
  }, gap);
  await wait(550);
};
const unspot = () => page.evaluate(() => window.tourSpot(null));
/** A title, chapter or end card. */
const card = async (id, ms, pills) => {
  await mark(id);
  const s = scene[id];
  const n = chapters.indexOf(id);
  const kind = s.kind === 'chapter' ? 'chapter' : id;
  await uncaption();
  await page.evaluate(([sc, k, label, p]) => window.tourCard(sc, k, label, p), [s, kind, n >= 0 ? `Part ${n + 1} of ${chapters.length}` : 'Oar Else Crew', pills ?? null]);
  await wait(700);
  await frame(id);
  await wait(ms - 700);
};
const uncard = async () => {
  await page.evaluate(() => window.tourCard(null));
  await wait(350);
};
/** A tap where a viewer can see it: the tap dot, then a pause. */
const tap = async (locator, pause = 900) => {
  await locator.scrollIntoViewIfNeeded();
  await wait(150);
  await locator.click();
  await wait(pause);
};
const button = (name, exact = true) => page.getByRole('button', { name, exact });
const tab = (name) => page.getByRole('tab', { name });
const dialog = () => page.locator('dialog[open]');
const top = async () => {
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  await wait(500);
};
const log = async (label) => {
  if (FRAMES && (await dialog().count())) console.log(`${label}:\n${await dialog().innerText()}\n`);
};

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
      // Full size before recording starts: a capture that starts small and grows mid-stream breaks the video.
      const track = stream.getVideoTracks()[0];
      await track.applyConstraints({ frameRate: 30, width: 780, height: 1688 });
      for (let i = 0; i < 50 && track.getSettings().width !== 780; i++) await new Promise((r) => setTimeout(r, 100));
      await new Promise((r) => setTimeout(r, 300));
      // High profile, level 4: Chrome keeps the full 780 × 1688 with it; iPhones play it.
      const rec = new MediaRecorder(stream, { mimeType: 'video/mp4;codecs=avc1.640028', videoBitsPerSecond: 1_000_000 });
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
      window.tourT0 = performance.now();
      window.tourRec = rec;
      go.remove();
    };
    document.body.append(go);
  });
  await page.click('#tour-go');
  await page.waitForFunction(() => window.tourRec);
} else await page.evaluate(() => (window.tourT0 = performance.now()));

/* ---------- 0. title ---------- */

await card('title', 900);
if (!FRAMES) {
  mkdirSync(out, { recursive: true });
  await page.screenshot({ path: join(out, 'poster.jpg'), type: 'jpeg', quality: 72, scale: 'css' });
}
await wait(1800);
await uncard();

/* ---------- 1. welcome ---------- */

await card('welcome', 1600);
await uncard();

await caption('layout', 'bottom');
await spot(page.locator('header.top'));
await frame('layout-top');
await wait(1200);
await page.evaluate(() => window.tourCapAt('top'));
await spot(page.locator('section.hero'));
await wait(1100);
await spot(page.locator('section.trk'));
await wait(1100);
await spot(page.getByRole('tablist', { name: 'Character' }));
await frame('layout-tabs');
await wait(1200);
await unspot();

await top();
await caption('cloud', 'bottom');
await spot(page.locator('header.top .sync'), 8);
await wait(500);
// A change, so the light shows it saving (and back).
await page.getByRole('button', { name: /^Sorcery points: spend one/ }).first().click();
await wait(500);
await frame('cloud');
await wait(1300);
await page.getByRole('button', { name: /^Sorcery points: restore one/ }).first().click();
await wait(1300);
await unspot();

await caption('group');
await tap(tab('Inventory'), 300);
await toPanel();
await tap(button('Group'), 900);
await frame('group');
await tap(button('Give an item to the group'), 800);
await log('GIVE');
await tap(dialog().getByRole('button', { name: /Silk rope/ }).first(), 800);
await log('GIVE 2');
if (await dialog().count()) await tap(dialog().getByRole('button', { name: /^Give/ }).first(), 1200);
const given = page.locator('#tabpanel').getByText('Silk rope').first();
await spot(given.locator('xpath=ancestor::*[contains(@class,"row")][1]'));
await frame('group-given');
await wait(1400);
await unspot();

await caption('history');
await top();
await tap(tab('History'), 300);
await toPanel();
await wait(200);
await frame('history');
// Last session's day: open it.
const older = () => page.locator('#tabpanel details.day:not([open]) > summary').first();
if (await older().count()) await tap(older(), 700);
// Bring last session up under the caption.
await page.locator('#tabpanel details.day').last().evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 150, behavior: 'smooth' }));
await wait(1300);
await frame('history-older');
await tap(button('Group inventory'), 700);
if (await older().count()) await tap(older(), 600);
await spot(page.locator('#tabpanel details:not(.day)').filter({ hasText: 'Rope, 50 ft' }).first());
await frame('history-group');
await wait(1500);
await unspot();

/* ---------- 2. at the table ---------- */

await card('table', 1600);
await uncard();
await top();
await tap(tab('Actions'), 300);

await caption('hp');
await tap(page.getByLabel('Hit point amount'), 300);
await page.getByLabel('Hit point amount').pressSequentially('7', { delay: 120 });
await tap(button('Damage'), 1200);
await frame('damage');
await page.getByLabel('Hit point amount').pressSequentially('4', { delay: 120 });
await tap(button('Heal'), 1100);

await caption('combat');
await tap(button('Start combat'), 800);
await spot(page.locator('section.trk .coins').first());
await frame('combat');
await wait(1300);
await unspot();
await tap(page.getByRole('button', { name: /^Action: / }), 1300);
await frame('menu');
await log('ACTION MENU');

await caption('cast');
await tap(dialog().getByText('Cast a spell'), 800);
await tap(dialog().getByRole('button', { name: /Magic Missile/ }).first(), 900);
if (await dialog().count()) {
  await log('CAST DIALOG');
  await tap(dialog().getByRole('button').filter({ hasText: /1st/ }).first(), 1000);
}
await frame('cast');
await spot(page.locator('section.trk').getByText(/rounds? left/).first());
await frame('countdown');
await wait(1500);
await unspot();

await caption('undo');
await tap(button('Undo'), 1700);

await caption('pips');
await tap(page.getByRole('button', { name: /^1st level slot: spend one/ }).last(), 900);
await frame('pips');
await tap(page.getByRole('button', { name: /^1st level slot: restore one/ }).first(), 1200);

await caption('companion');
await tap(page.getByRole('group', { name: 'Whose turn' }).getByRole('button', { name: 'Pickle' }), 1300);
await frame('companion');
// Its own actions are right there in the card.
await tap(page.getByRole('button', { name: 'Use Bite' }), 1500);
await frame('companion-bite');
await tap(page.getByRole('group', { name: 'Whose turn' }).getByRole('button', { name: 'Tidewick' }), 700);

await caption('round');
await tap(page.getByRole('button', { name: /Next round/ }), 700);
await spot(page.locator('section.trk').getByText(/rounds? left/).first());
await frame('round');
await wait(1300);
await unspot();
await tap(page.getByRole('button', { name: /End combat/ }), 600);

await caption('rest');
await top();
await tap(button('Short rest'), 900);
await log('SHORT REST');
const roll = dialog().locator('input[type="number"]').first();
if (await roll.count()) {
  await tap(roll, 200);
  await roll.pressSequentially('5', { delay: 150 });
  const add = dialog().getByRole('button', { name: /^Add|Spend|Roll/ }).first();
  if (await add.count()) await tap(add, 1000);
}
await frame('rest');
await wait(1200);
await tap(dialog().getByRole('button', { name: 'Cancel' }), 500);

/* ---------- 3. your character ---------- */

await card('yours', 1600);
await uncard();

await caption('tabs');
await top();
await tap(tab('Spellbook'), 300);
await toPanel();
await page.mouse.wheel(0, 300);
await wait(1100);
await frame('spells');
await tap(tab('Equipped'), 300);
await toPanel();
await wait(1300);
await frame('equipped');

await caption('sheet');
await top();
await tap(tab('Sheet'), 300);
await toPanel();
await wait(900);
await frame('sheet');
await tap(button('Level up'), 1700);
await frame('levelup');
await tap(dialog().getByRole('button', { name: 'Cancel' }), 500);

await caption('journal', 'bottom');
await top();
await tap(tab('Journal'), 300);
await toPanel();
await tap(button('New entry'), 700);
const title = dialog().getByRole('textbox').first();
if (await title.count()) await title.pressSequentially("Into the smugglers' caves", { delay: 35 });
await wait(700);
await frame('journal');
await tap(dialog().getByRole('button', { name: 'Cancel' }), 500);

await caption('edit');
await top();
await tap(button('Edit'), 1000);
await frame('edit');
const swatches = page.getByRole('group', { name: 'Theme' }).getByRole('button');
const count = await swatches.count();
const first = await swatches.evaluateAll((b) => b.findIndex((x) => x.getAttribute('aria-pressed') === 'true'));
for (const i of [2, 4, 6].filter((i) => i < count && i !== first)) {
  await swatches.nth(i).click();
  await wait(750);
  if (i === 4) await frame('theme');
}
if (first >= 0) await swatches.nth(first).click();
await wait(500);
await tap(button('Done editing'), 400);

/* ---------- end ---------- */

await card('end', 3800, ['Cloud save', 'Group inventory', 'History']);

/* ---------- save ---------- */

if (!FRAMES) {
  await page.evaluate(() => window.tourRec.stop());
  const b64 = await page.evaluate(() => window.tourDone);
  const video = faststart(Buffer.from(b64, 'base64'));
  // The picture must be the full phone size (tkhd width and height, 16.16 fixed point).
  const tk = video.indexOf('tkhd') + 4;
  const size = [video.readUInt32BE(tk + (video[tk] ? 88 : 76)) / 65536, video.readUInt32BE(tk + (video[tk] ? 92 : 80)) / 65536];
  if (size[0] !== 780 || size[1] !== 1688) throw new Error(`Recorded at ${size.join(' × ')}, not 780 × 1688. Nothing saved; run it again.`);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'tour.mp4'), video);
  for (const s of scenes) s.at = Math.round((starts[s.id] ?? 0) * 10) / 10;
  writeFileSync(tourFile, JSON.stringify(scenes, null, 2) + '\n');
  const length = await page.evaluate(() => (performance.now() - window.tourT0) / 1000);
  console.log(`tour.mp4: ${(video.length / 1e6).toFixed(2)} MB, ${length.toFixed(1)} s. Scene times written to src/lib/data/tour.json.`);
} else console.log(`Frames in ${framesDir}`);
await browser.close();
