/*
 * Records the how-to videos (public/tour/<id>.mp4 and <id>.jpg) with the bundled example character,
 * and writes each video's length and scene start times into src/lib/data/videos.json.
 *
 * Needs: the local Supabase stack running, `.env.local` pointing at it with TOUR_USERNAME and
 * TOUR_PASSWORD (a local-only login in the local "Tour party"; see supabase/README.md), `npm run dev`
 * running, and Google Chrome installed. No real player data is used: the group items and the
 * history from "last session" are made up here, on the local stack only.
 *
 *   node scripts/record-tour.mjs                 record every video in videos.json
 *   node scripts/record-tour.mjs highlights      record just the ones named
 *   node scripts/record-tour.mjs --frames [id…]  no video: a screenshot per step, for checking
 *
 * Each video starts from a fresh state: the example character, the tour party's stash reset.
 * Chrome records the tab itself (tab capture + MediaRecorder) and writes H.264 MP4, so iPhones play
 * it and no ffmpeg is needed. mp4-faststart.mjs then rewrites Chrome's fragmented file as an ordinary
 * MP4, so players can seek in it. The cards, captions, spotlight and tap dots are drawn by the page,
 * in a popover above everything (open dialogs too).
 *
 * Pace (David, 2026-12-10: take 2 was too fast): one idea and, where possible, one tap per scene. A
 * scene's caption shows for about a second before anything happens, the result stays up about two
 * seconds, and a scene lasts at least 6 s (longer captions: 2 s plus 0.3 s a word).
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
const videosFile = join(root, 'src/lib/data/videos.json');
const videos = JSON.parse(readFileSync(videosFile, 'utf8'));
const EMAIL = `${env.TOUR_USERNAME}@players.invalid`;

const sql = (q) => execFileSync('docker', ['exec', '-i', 'supabase_db_turnwise', 'psql', '-U', 'postgres', '-qtA', '-v', 'ON_ERROR_STOP=1'], { input: q }).toString().trim();
const lit = (s) => `'${String(s).replace(/'/g, "''")}'`;

/* ---------- a fresh start on the local stack ---------- */

/** The untouched example character, its history gone, and the tour party's stash as the videos expect it. */
function resetData() {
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
}

/** "Last session", a month ago: made-up history for the character and the group, so History has a story. */
function seedHistory(characterId) {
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
}

/* ---------- the overlay: cards, captions, spotlight, tap dots ---------- */

function installOverlay() {
  const css = getComputedStyle(document.body);
  const v = (n) => css.getPropertyValue(n).trim();
  const accent = v('--accent') || '#e0a050';
  const accentInk = v('--accent-ink') || '#111';
  const bg = v('--bg') || '#111';
  const ink = v('--ink') || '#fff';
  const disp = getComputedStyle(document.documentElement).getPropertyValue('--disp') || 'Georgia, serif';
  const body = getComputedStyle(document.documentElement).getPropertyValue('--body') || 'system-ui, sans-serif';

  // Big captions (David: take 2's were too small): a short headline, at most a short line under it.
  const style = document.createElement('style');
  style.textContent = `
    #tour-layer { position:fixed; inset:0; width:100%; height:100%; margin:0; padding:0; border:0; background:transparent; pointer-events:none; overflow:hidden; font-family:${body}; }
    #tour-cap { position:absolute; left:10px; right:10px; top:12px; padding:16px 16px 17px; border-radius:16px; background:rgba(8,12,18,.92);
      color:#fff; text-align:center; box-shadow:0 8px 26px rgba(0,0,0,.5); border:1px solid rgba(255,255,255,.14);
      opacity:0; transform:translateY(-8px); transition:opacity .3s, transform .3s; }
    #tour-cap.bottom { top:auto; bottom:16px; transform:translateY(8px); }
    #tour-cap.on { opacity:1; transform:none; }
    #tour-cap .h { font:700 27px/1.2 ${disp}; }
    #tour-cap .d { margin-top:6px; font:500 20px/1.3 ${body}; color:rgba(255,255,255,.85); }
    #tour-cap .d:empty { display:none; }
    .tour-new { display:inline-block; margin-right:9px; padding:2px 10px 3px; border-radius:999px; background:${accent}; color:${accentInk};
      font:800 14px/1.4 ${body}; letter-spacing:.08em; vertical-align:4px; animation:tour-pop .5s ease-out; }
    @keyframes tour-pop { 0% { transform:scale(.4); opacity:0 } 70% { transform:scale(1.15) } 100% { transform:scale(1); opacity:1 } }
    #tour-spot { position:absolute; border-radius:12px; box-shadow:0 0 0 9999px rgba(0,0,0,.62); border:2px solid ${accent};
      opacity:0; transition:left .45s ease, top .45s ease, width .45s ease, height .45s ease, opacity .3s; }
    #tour-spot.on { opacity:1; }
    #tour-card { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:16px;
      padding:36px; text-align:center; color:${ink}; opacity:0; transition:opacity .45s;
      background:radial-gradient(120% 70% at 50% 35%, color-mix(in srgb, ${accent} 30%, ${bg}) 0%, ${bg} 70%); }
    #tour-card.on { opacity:1; }
    #tour-card .t { font:700 44px/1.1 ${disp}; }
    #tour-card.end .t { font-size:36px; }
    #tour-card .x { font:500 23px/1.35 ${body}; opacity:.9; max-width:310px; }
    #tour-card .pills { display:flex; flex-wrap:wrap; justify-content:center; gap:9px; margin-top:8px; max-width:330px; }
    #tour-card .pills span { padding:6px 13px; border-radius:999px; border:1px solid ${accent}; color:${ink}; font:600 16px/1.2 ${body}; }
    #tour-card > * { animation:tour-rise .6s ease-out both; }
    #tour-card > *:nth-child(2) { animation-delay:.12s } #tour-card > *:nth-child(3) { animation-delay:.24s } #tour-card > *:nth-child(4) { animation-delay:.36s }
    @keyframes tour-rise { from { transform:translateY(14px); opacity:0 } to { transform:none; opacity:1 } }
    .tour-dot { position:absolute; width:46px; height:46px; border-radius:50%; background:rgba(255,255,255,.38); border:2px solid rgba(255,255,255,.9); transition:transform .5s, opacity .5s; }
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
      dot.style.left = `${e.clientX - 23}px`;
      dot.style.top = `${e.clientY - 23}px`;
      layer.append(dot);
      requestAnimationFrame(() => {
        dot.style.transform = 'scale(1.6)';
        dot.style.opacity = '0';
      });
      setTimeout(() => dot.remove(), 700);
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
      cap.querySelector('.d').textContent = s.text ?? '';
      cap.classList.add('on');
    }, 300);
  };
  window.tourCapAt = (where) => document.getElementById('tour-cap').classList.toggle('bottom', where === 'bottom');
  window.tourSpot = (r) => {
    const spot = document.getElementById('tour-spot');
    if (!r) return spot.classList.remove('on');
    Object.assign(spot.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
    spot.classList.add('on');
  };
  window.tourCard = (s, kind, pills) => {
    const card = document.getElementById('tour-card');
    if (!s) return card.classList.remove('on');
    card.className = kind;
    const emblem =
      '<svg width="96" height="96" viewBox="0 0 92 92" aria-hidden="true"><g fill="none" stroke="' + accent + '" stroke-width="5" stroke-linecap="round">' +
      '<path d="M14 78 L60 32"/><path d="M78 78 L32 32"/></g><g fill="' + accent + '"><rect x="61" y="4" width="11" height="34" rx="5.5" transform="rotate(45 66.5 21)"/>' +
      '<rect x="20" y="4" width="11" height="34" rx="5.5" transform="rotate(-45 25.5 21)"/></g></svg>';
    card.innerHTML =
      (kind === 'title' ? emblem : '') +
      `<div class="t">${esc(s.title)}</div>` +
      `<div class="x">${esc(s.text)}</div>` +
      (pills ? `<div class="pills">${pills.map((p) => `<span>${esc(p)}</span>`).join('')}</div>` : '');
    requestAnimationFrame(() => card.classList.add('on'));
  };
}

/* ---------- helpers, for the video being recorded ---------- */

let page;
let video;
let scene = {};
let starts = {};
let shot = 0;

const wait = (ms) => page.waitForTimeout(ms);
const frame = async (name) => {
  if (FRAMES) await page.screenshot({ path: join(framesDir, `${video.id}-${String(++shot).padStart(2, '0')}-${name}.png`) });
};
/** Note where a scene starts in the video. */
const mark = async (id) => {
  if (!FRAMES) starts[id] = await page.evaluate(() => Math.max(0, (performance.now() - window.tourT0) / 1000 - 0.3));
};
const caption = async (id, where = 'top') => {
  await mark(id);
  await page.evaluate(([s, w]) => window.tourCaption(s, w), [scene[id], where]);
  await wait(400);
};
const uncaption = () => page.evaluate(() => window.tourCaption(null));
/** Light up one thing on screen (scrolled into view first), dimming the rest. */
const spot = async (locator, pad = 6) => {
  await locator.scrollIntoViewIfNeeded();
  await wait(150);
  const b = await locator.boundingBox();
  if (b) await page.evaluate((r) => window.tourSpot(r), { x: b.x - pad, y: b.y - pad, w: b.width + pad * 2, h: b.height + pad * 2 });
  await wait(450);
};
const unspot = () => page.evaluate(() => window.tourSpot(null));
/** Scroll the tab's content up under the caption. */
const toPanel = async (gap = 170) => {
  await page.evaluate((g) => {
    const el = document.querySelector('[role="tablist"]');
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - g, behavior: 'smooth' });
  }, gap);
  await wait(600);
};
const top = async () => {
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  await wait(500);
};
/** A full-screen title or end card. */
const card = async (id, ms, pills) => {
  await mark(id);
  await uncaption();
  await page.evaluate(([sc, k, p]) => window.tourCard(sc, k, p), [scene[id], id === 'title' ? 'title' : 'end', pills ?? null]);
  await wait(800);
  await frame(id);
  await wait(ms - 800);
};
const uncard = async () => {
  await page.evaluate(() => window.tourCard(null));
  await wait(400);
};
/** A tap where a viewer can see it: the tap dot, then a pause. */
const tap = async (locator, pause = 900) => {
  await locator.scrollIntoViewIfNeeded();
  await wait(200);
  await locator.click();
  await wait(pause);
};
/**
 * One scene: the caption, a second to read it, what happens, then held until the scene has had its
 * time (at least 6 s; 2 s plus 0.3 s a word for longer captions).
 */
const beat = async (id, body, where = 'top') => {
  const t0 = Date.now();
  await caption(id, where);
  await wait(1000);
  await body();
  const s = scene[id];
  const words = `${s.title} ${s.text ?? ''}`.split(/\s+/).filter(Boolean).length;
  const left = Math.max(6000, 2000 + 300 * words) - (Date.now() - t0);
  if (left > 0) await wait(left);
  await unspot();
};
const button = (name, exact = true) => page.getByRole('button', { name, exact });
const tab = (name) => page.getByRole('tab', { name });
const dialog = () => page.locator('dialog[open]');
const log = async (label) => {
  if (FRAMES && (await dialog().count())) console.log(`${label}:\n${await dialog().innerText()}\n`);
};

/* ---------- the videos ---------- */

const SCRIPTS = {
  async highlights() {
    await card('title', 2600);
    await uncard();

    await beat(
      'cloud',
      async () => {
        await spot(page.locator('header.top .sync'), 8);
        // A change, so the light shows it saving, then saved.
        await page.getByRole('button', { name: /^Sorcery points: spend one/ }).first().click();
        await wait(600);
        await frame('cloud');
        await wait(1800);
      },
      'bottom',
    );

    await beat('group', async () => {
      await tap(tab('Inventory'), 300);
      await toPanel();
      await tap(button('Group'), 900);
      await spot(page.locator('#tabpanel'), 2);
      await frame('group');
      await wait(1800);
    });

    await beat('turn', async () => {
      await top();
      await tap(tab('Actions'), 300);
      await tap(button('Start combat'), 700);
      await spot(page.locator('section.trk .coins').first());
      await wait(900);
      await unspot();
      await tap(page.getByRole('button', { name: /^Action: / }), 1000);
      await log('ACTION MENU');
      await tap(dialog().getByText('Anyone can', { exact: true }), 700);
      await tap(dialog().getByRole('button', { name: / Dodge$/ }), 700);
      await spot(page.locator('section.trk .coins').first());
      await frame('turn');
      await wait(1800);
    });

    await beat('companion', async () => {
      await tap(page.getByRole('group', { name: 'Whose turn' }).getByRole('button', { name: 'Pickle' }), 900);
      await frame('companion');
      await tap(page.getByRole('button', { name: 'Use Bite' }), 700);
      await frame('companion-bite');
      await wait(1500);
      await tap(page.getByRole('group', { name: 'Whose turn' }).getByRole('button', { name: 'Tidewick' }), 300);
    });

    await beat('levelup', async () => {
      await top();
      await tap(tab('Sheet'), 300);
      await toPanel();
      await tap(button('Level up'), 1500);
      await log('LEVEL UP');
      await frame('levelup');
      const next = dialog().getByRole('button', { name: 'Next', exact: true });
      if (await next.count()) await tap(next, 1500);
      await log('LEVEL UP 2');
      await frame('levelup-2');
      await wait(800);
    });
    await page.keyboard.press('Escape');

    await card('end', 4200, ['Cloud save', 'Group inventory', 'Turn tracking', 'Companions', 'Level up']);
  },
};

/* ---------- record ---------- */

const named = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const unknown = named.filter((id) => !videos.some((v) => v.id === id));
if (unknown.length) throw new Error(`No video called ${unknown.join(', ')} in videos.json.`);
const todo = videos.filter((v) => !named.length || named.includes(v.id));
const missing = todo.filter((v) => !SCRIPTS[v.id]);
if (missing.length) throw new Error(`No script yet for ${missing.map((v) => v.id).join(', ')}.`);

if (FRAMES) mkdirSync(framesDir, { recursive: true });
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--auto-accept-this-tab-capture'] });

for (const v of todo) {
  video = v;
  scene = Object.fromEntries(v.scenes.map((s) => [s.id, s]));
  starts = {};
  shot = 0;
  resetData();

  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, colorScheme: 'dark' });
  page = await context.newPage();
  await page.goto(URL);
  // A tap first: the sign-in screen lets a box take focus only from a tap (or the keyboard).
  await page.getByLabel('Username').click();
  await page.getByLabel('Username').fill(env.TOUR_USERNAME);
  await page.getByLabel('Password').click();
  await page.getByLabel('Password').fill(env.TOUR_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('button', { name: 'Keep as mine' }).click();
  // Signing in offers the tour; this recording is the tour.
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.locator('.toast').waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(500);

  const characterId = await page.evaluate(() => JSON.parse(localStorage.getItem('turnwise.v2.characters') ?? '[]')[0]?.id);
  if (!characterId) throw new Error('No character after sign-in.');
  seedHistory(characterId);
  await page.evaluate(installOverlay);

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

  // The poster: the title card, once it has faded in.
  const script = SCRIPTS[v.id]();
  if (!FRAMES) {
    await page.waitForTimeout(1300);
    await page.screenshot({ path: join(out, `${v.id}.jpg`), type: 'jpeg', quality: 72, scale: 'css' });
  }
  await script;

  if (!FRAMES) {
    const length = await page.evaluate(() => (performance.now() - window.tourT0) / 1000);
    await page.evaluate(() => window.tourRec.stop());
    const b64 = await page.evaluate(() => window.tourDone);
    const file = faststart(Buffer.from(b64, 'base64'));
    // The picture must be the full phone size (tkhd width and height, 16.16 fixed point).
    const tk = file.indexOf('tkhd') + 4;
    const size = [file.readUInt32BE(tk + (file[tk] ? 88 : 76)) / 65536, file.readUInt32BE(tk + (file[tk] ? 92 : 80)) / 65536];
    if (size[0] !== 780 || size[1] !== 1688) throw new Error(`${v.id}: recorded at ${size.join(' × ')}, not 780 × 1688. Nothing saved; run it again.`);
    writeFileSync(join(out, `${v.id}.mp4`), file);
    v.length = Math.round(length * 10) / 10;
    for (const s of v.scenes) s.at = Math.round((starts[s.id] ?? 0) * 10) / 10;
    writeFileSync(videosFile, JSON.stringify(videos, null, 2) + '\n');
    console.log(`${v.id}.mp4: ${(file.length / 1e6).toFixed(2)} MB, ${length.toFixed(1)} s.`);
  }
  await context.close();
}
if (FRAMES) console.log(`Frames in ${framesDir}`);
else console.log('Lengths and scene times written to src/lib/data/videos.json.');
await browser.close();
