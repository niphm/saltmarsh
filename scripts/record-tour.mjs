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
    #tour-cap { position:absolute; left:10px; right:10px; top:40%; padding:16px 16px 17px; border-radius:16px; background:rgba(8,12,18,.94);
      color:#fff; text-align:center; box-shadow:0 8px 26px rgba(0,0,0,.5); border:1px solid color-mix(in srgb, ${accent} 55%, transparent);
      opacity:0; transform:scale(.96); transition:opacity .3s, transform .3s, top .45s ease; }
    #tour-cap.on { opacity:1; transform:none; }
    #app { transition:padding-top .5s ease; }
    #tour-cap .h { font:700 27px/1.2 ${disp}; }
    #tour-cap .d { margin-top:6px; font:500 20px/1.3 ${body}; color:rgba(255,255,255,.85); }
    #tour-cap .d:empty { display:none; }
    .tour-new { display:inline-block; margin-right:9px; padding:2px 10px 3px; border-radius:999px; background:${accent}; color:${accentInk};
      font:800 14px/1.4 ${body}; letter-spacing:.08em; vertical-align:4px; animation:tour-pop .5s ease-out; }
    @keyframes tour-pop { 0% { transform:scale(.4); opacity:0 } 70% { transform:scale(1.15) } 100% { transform:scale(1); opacity:1 } }
    #tour-spot { position:absolute; border-radius:12px; box-shadow:0 0 0 9999px rgba(0,0,0,.74); border:2px solid ${accent};
      opacity:0; transition:left .45s ease, top .45s ease, width .45s ease, height .45s ease, opacity .3s; }
    #tour-spot.on { opacity:1; }
    #tour-shade { position:absolute; inset:0; background:rgba(0,0,0,.74); opacity:0; transition:opacity .3s; }
    #tour-shade.on { opacity:1; }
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
  layer.innerHTML = '<div id="tour-shade"></div><div id="tour-spot"></div><div id="tour-cap"><div class="h"></div><div class="d"></div></div><div id="tour-card"></div>';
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
      // Taps that only get the screen ready for a scene (done in the shade) show nothing.
      if (window.tourQuiet) return;
      const dot = document.createElement('div');
      dot.className = 'tour-dot';
      layer.append(dot);
      // The circle stays on what was tapped, even if the page moves; gone if that disappears.
      const el = e.target.closest('button, [role="tab"], summary, a, input, label') ?? e.target;
      const r0 = el.getBoundingClientRect();
      const ox = e.clientX - r0.left;
      const oy = e.clientY - r0.top;
      const end = performance.now() + 700;
      const follow = () => {
        const r = el.getBoundingClientRect();
        if (!el.isConnected || !r.width) return dot.remove();
        dot.style.left = `${r.left + ox - 23}px`;
        dot.style.top = `${r.top + oy - 23}px`;
        if (performance.now() < end) requestAnimationFrame(follow);
        else dot.remove();
      };
      follow();
      requestAnimationFrame(() => {
        dot.style.transform = 'scale(1.6)';
        dot.style.opacity = '0';
      });
    },
    true,
  );

  /** A finger swiping from x1 to x2 along y. */
  window.tourSwipe = (y, x1, x2, ms) => {
    const dot = document.createElement('div');
    dot.className = 'tour-dot';
    Object.assign(dot.style, { left: `${x1 - 23}px`, top: `${y - 23}px`, transition: `left ${ms}ms ease-in-out, opacity .3s` });
    layer.append(dot);
    requestAnimationFrame(() => requestAnimationFrame(() => (dot.style.left = `${x2 - 23}px`)));
    setTimeout(() => (dot.style.opacity = '0'), ms + 100);
    setTimeout(() => dot.remove(), ms + 450);
  };

  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  // The caption sits right next to the lit-up area, on whichever side keeps it nearer the middle of the
  // screen, so a viewer's eyes stay in one place (David, 2026-12-10). With nothing lit up: mid-screen.
  let lit = null;
  let side = null; // within a scene the caption keeps its side when it can, so it doesn't jump about
  const GAP = 14;
  window.tourPlace = () => {
    const cap = document.getElementById('tour-cap');
    const h = cap.offsetHeight;
    const vh = window.innerHeight;
    let top = (vh - h) / 2;
    if (lit) {
      const sides = { above: lit.y - GAP - h, below: lit.y + lit.h + GAP };
      const fits = Object.keys(sides).filter((k) => sides[k] >= 8 && sides[k] + h <= vh - 8);
      const mid = (k) => Math.abs(sides[k] + h / 2 - vh / 2);
      const was = side;
      if (!fits.includes(side)) side = fits.sort((a, b) => mid(a) - mid(b))[0] ?? null;
      top = side ? sides[side] : Math.max(8, Math.min(vh - h - 8, lit.y + lit.h - h - 8));
      // Changing sides: fade out and back in where it goes, rather than sliding across the lit-up area.
      if (was && side !== was && cap.classList.contains('on')) {
        cap.classList.remove('on');
        setTimeout(() => {
          cap.style.transition = 'none';
          cap.style.top = `${Math.round(top)}px`;
          void cap.offsetWidth;
          cap.style.transition = '';
          cap.classList.add('on');
        }, 300);
        return;
      }
    }
    cap.style.top = `${Math.round(top)}px`;
  };
  /** Set the caption's words without showing it (so its height is known), then tourCapOn(). */
  window.tourCapSet = (s) => {
    const cap = document.getElementById('tour-cap');
    cap.classList.remove('on');
    cap.querySelector('.h').innerHTML = (s.new ? '<span class="tour-new">NEW</span>' : '') + esc(s.title);
    cap.querySelector('.d').textContent = s.text ?? '';
    side = null;
    window.tourPlace();
  };
  window.tourCapOn = () => document.getElementById('tour-cap').classList.add('on');
  window.tourCapOff = () => document.getElementById('tour-cap').classList.remove('on');
  window.tourCapHeight = () => document.getElementById('tour-cap').offsetHeight;
  window.tourSpot = (r) => {
    const spot = document.getElementById('tour-spot');
    document.getElementById('tour-shade').classList.remove('on');
    lit = r;
    if (!r) spot.classList.remove('on');
    else {
      // Coming back from hidden: appear in place (fading in) rather than sliding from the old place.
      const jump = !spot.classList.contains('on');
      if (jump) spot.style.transition = 'opacity .3s';
      Object.assign(spot.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
      if (jump) {
        void spot.offsetWidth;
        spot.style.transition = '';
      }
      spot.classList.add('on');
    }
    window.tourPlace();
  };
  /** Shade the whole screen (between lit-up areas, while the page moves), leaving the caption where it is. */
  window.tourSpotHide = () => {
    document.getElementById('tour-shade').classList.add('on');
    document.getElementById('tour-spot').classList.remove('on');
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
const uncaption = () => page.evaluate(() => window.tourCapOff());
/**
 * Light up an area, shading everything else, with the caption beside it. The page scrolls so the area
 * and the caption sit together in the middle of the screen. `to` can be a second locator: the lit-up
 * area then runs from the top of the first to the bottom of the second.
 */
const spot = async (locator, { pad = 6, to } = {}) => {
  const box = async () => {
    const a = await locator.boundingBox();
    const b = to ? await to.boundingBox() : a;
    return a && b && { x: Math.min(a.x, b.x), y: a.y, w: Math.max(a.x + a.width, b.x + b.width) - Math.min(a.x, b.x), h: b.y + b.height - a.y };
  };
  // A tab cut off at the side of the tab bar: slide the bar along (only sideways).
  await locator.evaluate((el) => {
    const bar = el.closest('[role="tablist"]');
    if (!bar || bar === el) return;
    const r = el.getBoundingClientRect();
    const t = bar.getBoundingClientRect();
    if (r.right > t.right) bar.scrollLeft += r.right - t.right + 24;
    if (r.left < t.left) bar.scrollLeft -= t.left - r.left + 24;
  });
  let b = await box();
  if (!b) return;
  const inDialog = await locator.evaluate((el) => !!el.closest('dialog'));
  if (!inDialog) {
    const capH = await page.evaluate(() => window.tourCapHeight());
    // The caption above the area, the two together centred (or the area at the top, if it's tall).
    const vh = 844;
    const want = Math.max(8, (vh - (b.h + capH + 14)) / 2) + capH + 14;
    if (Math.abs(b.y - want) > 2) {
      // The old spotlight fades while the page moves, so nothing lights up the wrong thing on the way.
      await page.evaluate(() => window.tourSpotHide());
      await wait(300);
      await page.evaluate((d) => window.scrollTo({ top: window.scrollY + d, behavior: 'smooth' }), b.y - want);
      await wait(700);
      b = await box();
    }
  }
  await page.evaluate((r) => window.tourSpot(r), { x: b.x - pad, y: b.y - pad, w: b.w + pad * 2, h: b.h + pad * 2 });
  await wait(500);
};
/** Shade everything (nothing lit up). */
const unspot = () => page.evaluate(() => window.tourSpotHide());
/** No shade at all (for the cards). */
const unshade = () => page.evaluate(() => window.tourSpot(null));
const top = async () => {
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  await wait(500);
};
/** A full-screen title or end card. */
const card = async (id, ms, pills) => {
  await mark(id);
  await uncaption();
  await unshade();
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
 * One scene: `ready` gets the screen there (a tab, say), then the area lights up with the caption
 * beside it, a second to read it, what happens, then held until the scene has had its time (at least
 * 6 s; 2 s plus 0.3 s a word for longer captions).
 */
const beat = async (id, { ready, area, body = async () => {} }) => {
  const t0 = Date.now();
  await mark(id);
  await uncaption();
  await unspot();
  await wait(350); // the old spotlight fades before anything moves
  await page.evaluate(() => (window.tourQuiet = true));
  if (ready) await ready();
  await page.evaluate(() => (window.tourQuiet = false));
  await page.evaluate((s) => window.tourCapSet(s), scene[id]);
  // `area` gives a locator, or [locator, spot options].
  const a = area?.();
  if (Array.isArray(a)) await spot(...a);
  else if (a) await spot(a);
  else await unspot();
  await page.evaluate(() => window.tourCapOn());
  // The list's thumbnail: the video's first scene, lit up and captioned.
  if (!FRAMES && id === video.scenes.find((x) => x.kind === 'scene')?.id) {
    await wait(500);
    await page.screenshot({ path: join(out, `${video.id}.jpg`), type: 'jpeg', quality: 72, scale: 'css' });
    await wait(800);
  } else await wait(1300);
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

/* ---------- things on screen, and moves the videos share ---------- */

const trk = () => page.locator('section.trk');
const hero = () => page.locator('section.hero');
const shown = () => page.locator('dialog[open]');
const tabs = () => page.getByRole('tablist', { name: 'Character' });
const strip = () => page.getByRole('region', { name: 'Spell slots and resources' });
const header = () => page.locator('header.top');
const toast = () => page.locator('.toast');
const panel = () => page.locator('#tabpanel');
const rowOf = (text) => panel().getByText(text).first().locator('xpath=ancestor::*[contains(@class,"row")][1]');
const whose = (name) => trk().getByRole('group', { name: 'Whose turn' }).getByRole('button', { name });
/** The first thing that can be chosen in an open menu. */
const firstChoice = () => shown().locator('.opt button:not([disabled])').first();
/** The top bar lives at the very top of the page; slide the page down so it sits mid-screen. */
const lowerTop = async () => {
  const capH = (await page.evaluate(() => window.tourCapHeight())) || 110;
  await page.evaluate((capH) => {
    window.scrollTo({ top: 0 });
    const h = document.querySelector('header.top').offsetHeight;
    document.getElementById('app').style.paddingTop = `${Math.round((innerHeight - h - capH - 14) / 2 + capH + 14)}px`;
  }, capH);
  await wait(700);
};
const raiseTop = async () => {
  await page.evaluate(() => (document.getElementById('app').style.paddingTop = ''));
  await wait(600);
};
/** The tab bar back at its start (Companions and the rest cut off at the right). */
const tabsHome = () => tabs().evaluate((bar) => (bar.scrollLeft = 0));
/** A finger swipes the tab bar along to its end. */
const swipeTabs = async () => {
  const bar = await tabs().boundingBox();
  await page.evaluate(([y, x1, x2]) => window.tourSwipe(y, x1, x2, 700), [bar.y + bar.height / 2, bar.x + bar.width - 50, bar.x + 70]);
  await wait(150);
  await tabs().evaluate((el) => el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' }));
  await wait(1000);
};
/** Type into the hit point box. */
const amount = async (n) => {
  const box = page.getByLabel('Hit point amount');
  await tap(box, 200);
  await box.pressSequentially(String(n), { delay: 160 });
  await wait(300);
};
/** Start combat without showing it (getting a scene ready). */
const quietCombat = async () => {
  await page.evaluate(() => window.scrollTo({ top: 0 }));
  if (await button('Start combat').count()) await button('Start combat').click();
  await wait(400);
};

/* ---------- the videos ---------- */

const SCRIPTS = {
  async highlights() {
    await card('title', 2600);
    await uncard();

    await beat('cloud', {
      // The save light lives at the very top; slide the page down so it sits mid-screen for this scene.
      ready: async () => {
        const capH = await page.evaluate(() => window.tourCapHeight());
        await page.evaluate((capH) => {
          const h = document.querySelector('header.top').offsetHeight;
          document.getElementById('app').style.paddingTop = `${Math.round((innerHeight - h - capH - 14) / 2 + capH + 14)}px`;
        }, capH || 110);
        await wait(700);
      },
      area: () => page.locator('header.top'),
      body: async () => {
        // A change, so the light shows it saving, then saved. (No scrolling: the light stays where it is.)
        await page.getByRole('button', { name: /^Sorcery points: spend one/ }).first().evaluate((b) => b.click());
        await wait(700);
        await frame('cloud');
        await wait(2000);
      },
    });

    // The Inventory tab, then the group's stash under it.
    await beat('group', {
      ready: async () => {
        await page.evaluate(() => (document.getElementById('app').style.paddingTop = ''));
        await wait(600);
      },
      area: () => tab('Inventory'),
      body: async () => {
        await tap(tab('Inventory'), 0);
        await spot(tabs(), { to: button('Group') });
        await tap(button('Group'), 0);
        await spot(tabs(), { to: rowOf('Rowboat'), pad: 8 });
        await frame('group');
        await wait(2400);
      },
    });

    await beat('turn', {
      ready: async () => {
        await page.evaluate(() => window.scrollTo({ top: 0 }));
        await tap(tab('Actions'), 400);
      },
      area: trk,
      body: async () => {
        await tap(button('Start combat'), 0);
        await spot(trk());
        await wait(600);
        await tap(page.getByRole('button', { name: /^Action: / }), 300);
        await spot(shown());
        await log('ACTION MENU');
        await frame('turn-menu');
        await wait(600);
        await tap(shown().getByText('Anyone can', { exact: true }), 600);
        await tap(shown().getByRole('button', { name: / Dodge$/ }), 200);
        await spot(trk());
        await frame('turn');
        await wait(1800);
      },
    });

    // The tab bar with Companions cut off, a swipe along to it, the tab, then what's in it, then the
    // companion's turn in the combat card.
    await beat('companion', {
      ready: () => tabs().evaluate((bar) => (bar.scrollLeft = 0)),
      area: tabs,
      body: async () => {
        await wait(500);
        const bar = await tabs().boundingBox();
        await frame('companion-bar');
        await page.evaluate(([y, x1, x2]) => window.tourSwipe(y, x1, x2, 700), [bar.y + bar.height / 2, bar.x + bar.width - 50, bar.x + 70]);
        await wait(150);
        await tabs().evaluate((el) => el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' }));
        await wait(1000);
        await frame('companion-swiped');
        await spot(tab('Companions'));
        await wait(600);
        await tap(tab('Companions'), 0);
        await spot(tabs(), { to: page.locator('#tabpanel'), pad: 8 });
        await frame('companion-tab');
        await wait(1800);
        // Up to the combat card (fading the spotlight on the way).
        await page.evaluate(() => window.tourSpotHide());
        await wait(300);
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
        await wait(700);
        await spot(trk());
        await wait(500);
        await tap(trk().getByRole('group', { name: 'Whose turn' }).getByRole('button', { name: 'Pickle' }), 0);
        // The combat card and the companion's card under it, down to the attack it's about to use.
        await spot(trk(), { to: page.getByRole('button', { name: 'Use Bite' }).first(), pad: 8 });
        await frame('companion');
        await wait(900);
        await tap(page.getByRole('button', { name: 'Use Bite' }).first(), 500);
        await frame('companion-bite');
        await wait(1800);
      },
    });

    await beat('levelup', {
      ready: async () => {
        await page.getByRole('group', { name: 'Whose turn' }).getByRole('button', { name: 'Tidewick' }).click();
        await page.evaluate(() => window.scrollTo({ top: 0 }));
        await tap(tab('Sheet'), 400);
      },
      area: () => button('Level up'),
      body: async () => {
        await tap(button('Level up'), 500);
        await spot(shown());
        await log('LEVEL UP');
        await frame('levelup');
        await wait(1600);
        await tap(shown().getByRole('button', { name: 'Next', exact: true }), 0);
        await spot(shown());
        await log('LEVEL UP 2');
        await frame('levelup-2');
        await wait(1800);
      },
    });
    await page.keyboard.press('Escape');

    await card('end', 4200, ['Cloud save', 'Group inventory', 'Turn tracking', 'Companions', 'Level up']);
  },

  async finding() {
    await card('title', 2000);
    await uncard();
    await beat('top', {
      ready: lowerTop,
      area: header,
      body: async () => {
        await frame('top');
        await wait(2500);
      },
    });
    await beat('hero', {
      ready: raiseTop,
      area: hero,
      body: async () => {
        await frame('hero');
        await wait(2500);
      },
    });
    await beat('combat', {
      area: trk,
      body: async () => {
        await frame('combat');
        await wait(2500);
      },
    });
    await beat('tabs', {
      ready: tabsHome,
      area: tabs,
      body: async () => {
        await wait(400);
        await swipeTabs();
        await frame('tabs');
        await wait(1500);
      },
    });
    await beat('help', {
      ready: async () => {
        await tabsHome();
        await lowerTop();
      },
      area: () => button('How-to videos'),
      body: async () => {
        await tap(button('How-to videos'), 300);
        // The list's top: the heading and the first few videos (the whole dialog leaves no room for the caption).
        await spot(shown().locator('h3').first(), { to: shown().locator('.pick').nth(2), pad: 12 });
        await frame('help');
        await wait(2500);
      },
    });
    await page.keyboard.press('Escape');
  },

  async hp() {
    await card('title', 2000);
    await uncard();
    await beat('damage', {
      area: hero,
      body: async () => {
        await amount(7);
        await tap(button('Damage'), 300);
        await frame('damage');
        await wait(1800);
      },
    });
    await beat('heal', {
      area: hero,
      body: async () => {
        await amount(4);
        await tap(button('Heal'), 300);
        await frame('heal');
        await wait(1800);
      },
    });
    await beat('temp', {
      area: hero,
      body: async () => {
        await amount(5);
        await tap(button('Temp'), 300);
        await spot(hero());
        await frame('temp');
        await wait(1800);
      },
    });
    await beat('condition', {
      area: hero,
      body: async () => {
        await page.getByLabel('Add condition').selectOption('Prone');
        await wait(300);
        await spot(hero());
        await frame('condition');
        await wait(1500);
        await tap(button('Remove Prone'), 300);
        await spot(hero());
        await wait(1500);
      },
    });
    await beat('short', {
      ready: lowerTop,
      area: header,
      body: async () => {
        await tap(button('Short rest'), 400);
        await spot(shown());
        await log('SHORT REST');
        const roll = shown().locator('input[type="number"]').first();
        await tap(roll, 200);
        await roll.pressSequentially('5', { delay: 160 });
        await tap(shown().getByRole('button', { name: 'Spend a hit die' }), 300);
        await spot(shown());
        await frame('short');
        await wait(1500);
        await tap(shown().getByRole('button', { name: 'Rest', exact: true }), 300);
        await spot(header());
        await wait(1200);
      },
    });
    await beat('long', {
      area: header,
      body: async () => {
        await tap(button('Long rest'), 400);
        if (await shown().count()) {
          await spot(shown());
          await log('LONG REST');
          await wait(1200);
          await tap(shown().getByRole('button', { name: 'Rest anyway' }), 300);
        }
        await unspot();
        await raiseTop();
        await spot(hero(), { to: strip() });
        await frame('long');
        await wait(2000);
      },
    });
  },

  async combat() {
    await card('title', 2000);
    await uncard();
    await beat('start', {
      area: trk,
      body: async () => {
        await tap(button('Start combat'), 0);
        await spot(trk());
        await frame('start');
        await wait(2000);
      },
    });
    await beat('action', {
      area: trk,
      body: async () => {
        await tap(page.getByRole('button', { name: /^Action: / }), 300);
        await spot(shown());
        await log('ACTION MENU');
        await wait(800);
        await tap(shown().getByText('Attack', { exact: true }), 600);
        await log('ATTACK');
        await frame('action-menu');
        await tap(firstChoice(), 200);
        if (await shown().count()) {
          await log('AFTER ATTACK');
          await spot(shown());
          await wait(800);
          await tap(firstChoice(), 200);
        }
        await spot(trk());
        await frame('action');
        await wait(1800);
      },
    });
    await beat('bonus', {
      area: trk,
      body: async () => {
        await tap(page.getByRole('button', { name: /^Bonus action: / }), 300);
        await spot(shown());
        await log('BONUS MENU');
        await frame('bonus-menu');
        await wait(1800);
        await tap(shown().getByRole('button', { name: 'Close', exact: true }), 200);
        await spot(trk());
        await tap(page.getByRole('button', { name: /^Reaction: / }), 300);
        await spot(shown());
        await log('REACTION MENU');
        await frame('reaction-menu');
        await wait(1800);
        await tap(shown().getByRole('button', { name: 'Close', exact: true }), 200);
        await spot(trk());
      },
    });
    await beat('move', {
      area: trk,
      body: async () => {
        for (let i = 0; i < 3; i++) await tap(button('Move 5 ft'), 600);
        await frame('move');
        await wait(1400);
      },
    });
    await beat('next', {
      area: trk,
      body: async () => {
        await tap(page.getByRole('button', { name: /Next round/ }), 0);
        await spot(trk());
        await frame('next');
        await wait(2000);
      },
    });
    await beat('end', {
      area: trk,
      body: async () => {
        await tap(page.getByRole('button', { name: /End combat/ }), 300);
        if (await shown().count()) {
          await log('END');
          await spot(shown());
          await wait(1000);
          await tap(shown().locator('.dbtn .btn.pri').first(), 300);
        }
        await spot(trk());
        await frame('end');
        await wait(1800);
      },
    });
  },

  async spells() {
    await card('title', 2000);
    await uncard();
    await beat('cast', {
      ready: quietCombat,
      area: trk,
      body: async () => {
        await tap(page.getByRole('button', { name: /^Action: / }), 300);
        await spot(shown());
        await wait(700);
        await tap(shown().getByText('Cast a spell', { exact: true }), 600);
        await tap(shown().getByRole('button', { name: /Magic Missile/ }).first(), 300);
        if (await shown().count()) {
          await log('CAST');
          await spot(shown());
          await frame('cast');
          await wait(1000);
          await tap(shown().getByRole('button').filter({ hasText: /1st/ }).first(), 300);
        }
        await spot(trk());
        await wait(1200);
      },
    });
    await beat('slot', {
      area: strip,
      body: async () => {
        await frame('slot');
        await wait(2500);
      },
    });
    await beat('conc', {
      area: trk,
      body: async () => {
        await tap(page.getByRole('button', { name: /Next round/ }), 0);
        await spot(trk());
        await frame('conc');
        await wait(2000);
      },
    });
    await beat('pips', {
      area: strip,
      body: async () => {
        await tap(page.getByRole('button', { name: /^1st level slot: spend one/ }).last(), 1200);
        await frame('pips');
        await tap(page.getByRole('button', { name: /^1st level slot: restore one/ }).first(), 1500);
      },
    });
    await beat('undo', {
      ready: async () => {
        await page.getByRole('button', { name: /^1st level slot: spend one/ }).last().evaluate((b) => b.click());
        await wait(300);
      },
      area: () => [strip(), { to: toast() }],
      body: async () => {
        await tap(toast().getByRole('button', { name: 'Undo' }), 300);
        await spot(strip());
        await frame('undo');
        await wait(1800);
      },
    });
  },

  async companions() {
    await card('title', 2000);
    await uncard();
    await beat('tab', {
      ready: tabsHome,
      area: tabs,
      body: async () => {
        await wait(400);
        await swipeTabs();
        await spot(tab('Companions'));
        await wait(500);
        await tap(tab('Companions'), 0);
        await spot(tabs(), { to: panel(), pad: 8 });
        await frame('tab');
        await wait(1800);
      },
    });
    await beat('hp', {
      area: () => [tabs(), { to: panel(), pad: 8 }],
      body: async () => {
        await tap(panel().getByRole('button', { name: 'Damage 1' }), 700);
        await tap(panel().getByRole('button', { name: 'Damage 1' }), 700);
        await frame('hp');
        await wait(800);
        await tap(panel().getByRole('button', { name: 'Heal 1' }), 1200);
      },
    });
    await beat('turn', {
      ready: quietCombat,
      area: trk,
      body: async () => {
        await tap(whose('Pickle'), 0);
        await spot(trk(), { to: page.getByRole('button', { name: 'Use Bite' }).first(), pad: 8 });
        await frame('turn');
        await wait(2000);
      },
    });
    await beat('attack', {
      area: () => [trk(), { to: page.getByRole('button', { name: 'Use Bite' }).first(), pad: 8 }],
      body: async () => {
        await tap(page.getByRole('button', { name: 'Use Bite' }).first(), 300);
        await frame('attack');
        await wait(2000);
      },
    });
    await beat('back', {
      area: () => [trk(), { to: page.getByRole('button', { name: 'Use Bite' }).first(), pad: 8 }],
      body: async () => {
        await tap(whose('Tidewick'), 0);
        await spot(trk());
        await frame('back');
        await wait(2000);
      },
    });
  },

  async group() {
    await card('title', 2000);
    await uncard();
    await beat('open', {
      area: () => tab('Inventory'),
      body: async () => {
        await tap(tab('Inventory'), 0);
        await spot(tabs(), { to: button('Group') });
        await tap(button('Group'), 0);
        await spot(tabs(), { to: rowOf('Rowboat'), pad: 8 });
        await frame('open');
        await wait(2200);
      },
    });
    await beat('give', {
      area: () => button('Give an item to the group'),
      body: async () => {
        await tap(button('Give an item to the group'), 400);
        await spot(shown());
        await log('GIVE');
        await wait(800);
        await tap(shown().getByRole('button', { name: /Silk rope/ }).first(), 400);
        if (await shown().count()) {
          await log('GIVE 2');
          await spot(shown());
          await wait(800);
          await tap(shown().getByRole('button', { name: /^Give/ }).first(), 300);
        }
        await spot(rowOf('Silk rope'), { pad: 8 });
        await frame('give');
        await wait(1800);
      },
    });
    await beat('take', {
      area: () => [rowOf('Potion of Healing'), { pad: 8 }],
      body: async () => {
        await tap(page.getByRole('button', { name: 'Take one Potion of Healing' }), 400);
        if (await shown().count()) {
          await log('TAKE');
          await spot(shown());
          await wait(800);
          await tap(shown().locator('.dbtn .btn.pri').first(), 300);
        }
        await spot(rowOf('Potion of Healing'), { pad: 8 });
        await frame('take');
        await wait(1800);
      },
    });
    await beat('purse', {
      area: () => [panel().getByText(/purse/i).first(), { to: page.getByLabel('Group coin amount'), pad: 10 }],
      body: async () => {
        const box = page.getByLabel('Group coin amount');
        await tap(box, 200);
        await box.pressSequentially('10', { delay: 160 });
        await wait(300);
        await tap(panel().getByRole('button', { name: 'Add', exact: true }), 300);
        await frame('purse');
        await wait(1800);
      },
    });
  },

  async history() {
    await card('title', 2000);
    await uncard();
    await beat('tab', {
      // A few changes first, so today has something in it.
      ready: async () => {
        await page.getByLabel('Hit point amount').fill('6');
        await button('Damage').click();
        await wait(300);
        await page.getByRole('button', { name: /^1st level slot: spend one/ }).last().click();
        await wait(1500);
        await page.evaluate(() => window.scrollTo({ top: 0 }));
        await tabsHome();
      },
      area: tabs,
      body: async () => {
        await wait(400);
        await swipeTabs();
        await spot(tab('History'));
        await wait(500);
        await tap(tab('History'), 600);
        await spot(tabs(), { to: page.getByRole('group', { name: 'Whose history' }), pad: 8 });
        await frame('tab');
        await wait(1500);
      },
    });
    await beat('today', {
      area: () => [panel().locator('details.day').first(), { pad: 6 }],
      body: async () => {
        await frame('today');
        await wait(2500);
      },
    });
    await beat('last', {
      area: () => [panel().locator('details.day:not([open]) > summary').first(), { pad: 6 }],
      body: async () => {
        await tap(panel().locator('details.day:not([open]) > summary').first(), 400);
        await spot(panel().locator('details.day').last(), { pad: 6 });
        await frame('last');
        await wait(2000);
      },
    });
    await beat('group', {
      ready: async () => {
        await page.evaluate(() => window.scrollTo({ top: 0 }));
      },
      area: () => page.getByRole('group', { name: 'Whose history' }),
      body: async () => {
        await tap(button('Group inventory'), 600);
        const older = panel().locator('details.day:not([open]) > summary').first();
        if (await older.count()) await tap(older, 500);
        await spot(panel().locator('details.day').last(), { pad: 6 });
        await frame('group');
        await wait(2200);
      },
    });
  },

  async yours() {
    await card('title', 2000);
    await uncard();
    await beat('spells', {
      area: () => tab('Spellbook'),
      body: async () => {
        await tap(tab('Spellbook'), 0);
        await spot(tabs(), { to: panel().locator('.row').nth(3), pad: 8 });
        await frame('spells');
        await wait(2200);
      },
    });
    await beat('gear', {
      area: () => tab('Equipped'),
      body: async () => {
        await tap(tab('Equipped'), 0);
        await spot(tabs(), { to: panel(), pad: 8 });
        await frame('gear');
        await wait(2200);
      },
    });
    await beat('sheet', {
      ready: tabsHome,
      area: tabs,
      body: async () => {
        await wait(300);
        await swipeTabs();
        await spot(tab('Sheet'));
        await wait(400);
        await tap(tab('Sheet'), 0);
        await spot(tabs(), { to: button('Level up'), pad: 8 });
        await frame('sheet');
        await wait(2000);
      },
    });
    await beat('levelup', {
      area: () => button('Level up'),
      body: async () => {
        await tap(button('Level up'), 400);
        await spot(shown());
        await wait(1600);
        await tap(shown().getByRole('button', { name: 'Next', exact: true }), 0);
        await spot(shown());
        await frame('levelup');
        await wait(1800);
      },
    });
    await page.keyboard.press('Escape');
    await beat('journal', {
      ready: async () => {
        await page.evaluate(() => window.scrollTo({ top: 0 }));
      },
      area: () => tab('Journal'),
      body: async () => {
        await tap(tab('Journal'), 0);
        await spot(tabs(), { to: button('New entry'), pad: 8 });
        await wait(800);
        await tap(button('New entry'), 400);
        await spot(shown());
        const title = shown().getByRole('textbox').first();
        await spot(shown().locator('h3').first(), { to: title, pad: 12 });
        await title.pressSequentially("Into the smugglers' caves", { delay: 45 });
        await frame('journal');
        await wait(1500);
      },
    });
    await page.keyboard.press('Escape');
    await beat('edit', {
      ready: lowerTop,
      area: header,
      body: async () => {
        await tap(button('Edit'), 300);
        await spot(header());
        const swatches = page.getByRole('group', { name: 'Theme' }).getByRole('button');
        const first = await swatches.evaluateAll((b) => b.findIndex((x) => x.getAttribute('aria-pressed') === 'true'));
        for (const i of [2, 4, 6]) {
          await swatches.nth(i).click();
          await wait(900);
          if (i === 4) await frame('edit');
        }
        if (first >= 0) await swatches.nth(first).click();
        await wait(600);
        await tap(button('Done editing'), 300);
        await spot(header());
        await wait(800);
      },
    });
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

  await SCRIPTS[v.id]();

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
