// sounds-panel acceptance (PLAN §6b, M5), printed as PASS/FAIL lines. Needs a running
// production server (npm run build && npx next start -p 3100) and playwright-cli.
//
//   node scripts/sounds-panel-acceptance.mjs [--base http://localhost:3100]
//
// The checks that need real sound (fade-in, resume, Retry, mute, pause on break, clipping)
// run once sound-core has merged (src/audio/engine.ts exists); until then they print SKIP.
// Sound is measured with a meter spliced in front of the speakers: every connect() to the
// live AudioContext's destination goes through an analyser first (offline renders are left alone).
import { existsSync, mkdirSync } from "node:fs";
import { baseFrom, session } from "./pw.mjs";

const base = baseFrom(process.argv.slice(2));
const CORE = existsSync("src/audio/engine.ts");
const SHOTS = "docs/screenshots/sounds-panel";
mkdirSync(SHOTS, { recursive: true });
const { cli, run } = session("sounds-panel");
let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
  if (!ok) failed++;
};
const skip = (name) => console.log(`SKIP  ${name}  (needs sound-core)`);

const H = `
  const BASE = ${JSON.stringify(base)};
  const SHOTS = ${JSON.stringify(SHOTS)};
  const store = (p, k) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), k);
  const fresh = async (p, extra = {}, sounds = null) => {
    await p.goto(BASE + '/');
    await p.evaluate(([extra, sounds]) => {
      localStorage.clear();
      localStorage.setItem('nook:meta', JSON.stringify({ v: 2, migratedAt: Date.now(), from: 'fresh' }));
      localStorage.setItem('nook:settings', JSON.stringify({ v: 2, minutes: { focus: 25, short: 5, long: 15 }, roundsBeforeLongBreak: 4,
        autoStartBreaks: true, autoStartFocus: false, fadeWhileFocusing: false, checkIn: false, breakSuggestions: true,
        deskWindowOnStart: false, chime: 'bell', notifications: false, calmMotion: false, room: 'cabin', ...extra }));
      if (sounds) localStorage.setItem('nook:sounds', JSON.stringify(sounds));
    }, [extra, sounds]);
    await p.reload();
    await p.locator('[data-geo=primary]:not([disabled])').waitFor();
  };
  const sheet = (p) => p.getByRole('dialog', { name: 'Sounds' });
  const openSounds = async (p) => { await p.locator('[data-geo=nav-sounds]').click(); await sheet(p).waitFor(); await p.waitForTimeout(400); };
  const musicTab = async (p) => { await sheet(p).locator('[data-sounds-tab=music]').click(); await p.waitForTimeout(250); };
  const closeSheet = async (p) => { await sheet(p).getByRole('button', { name: 'Close' }).click(); await p.waitForTimeout(400); };
  const box = (l) => l.boundingBox().then((b) => b && [b.x, b.y, b.width, b.height].map((v) => Math.round(v)));
  const boxes = (p) => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-geo]')].map((e) => {
    const r = e.getBoundingClientRect(); return [e.dataset.geo, [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10)];
  })));
  const moved = (a, b, keys) => keys.filter((k) => a[k] && (!b[k] || a[k].some((v, i) => Math.abs(v - b[k][i]) > 1)));
  // the meter: RMS and peak of everything that reaches the speakers
  const meter = (p) => p.addInitScript(() => {
    const connect = AudioNode.prototype.connect;
    const taps = new WeakMap();
    AudioNode.prototype.connect = function (dest, ...rest) {
      if (dest instanceof AudioDestinationNode && dest.context instanceof AudioContext) {
        let a = taps.get(dest.context);
        if (!a) {
          a = dest.context.createAnalyser();
          a.fftSize = 2048;
          connect.call(a, dest);
          taps.set(dest.context, a);
          (window.__meters ||= []).push(a);
        }
        return connect.call(this, a, ...rest);
      }
      return connect.call(this, dest, ...rest);
    };
    window.__level = () => {
      let rms = 0, peak = 0;
      for (const a of window.__meters || []) {
        const d = new Float32Array(a.fftSize);
        a.getFloatTimeDomainData(d);
        let s = 0;
        for (const v of d) { s += v * v; peak = Math.max(peak, Math.abs(v)); }
        rms = Math.max(rms, Math.sqrt(s / d.length));
      }
      return { rms, peak };
    };
  });
  const level = (p) => p.evaluate(() => window.__level ? window.__level() : { rms: 0, peak: 0 });
  const chip = (p) => p.locator('[data-geo=sound]');
`;

cli("open", `${base}/`);
try {
  // ---- the panel at both widths: the settings-sheet habit, controls write the mix ----
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const r = run(`async page => {${H}
      await page.setViewportSize({ width: ${w}, height: ${h} });
      await fresh(page);
      const before = await boxes(page);
      await openSounds(page);
      const s = sheet(page);
      const r = {};
      r.moved = moved(before, await boxes(page), ['bar', 'primary', 'nav', 'room-name', 'sound']);
      // Mix tab: master on top, then the presets, then channel rows, then the footer
      r.tabs = await s.getByRole('tab').allInnerTexts();
      r.groups = await s.locator('section h3').allInnerTexts();
      r.master = await s.getByRole('slider', { name: 'Master volume', exact: true }).count();
      r.chips = await s.getByRole('group', { name: 'Presets' }).getByRole('button').count();
      r.yourMix = await s.getByText('Your mix').isVisible();
      r.rows = await s.locator('[data-geo^=channel-]').count();
      r.switches = await s.getByRole('switch').count();
      r.footer = await s.getByRole('switch', { name: 'Pause sounds on breaks', exact: true }).isVisible();
      // every row on one grid: icon tiles, names and sliders share their left edges, values their right
      r.grid = await s.evaluate((e) => {
        const rows = [...e.querySelectorAll('[data-geo^=channel-]')];
        const left = (q) => new Set(rows.map((row) => Math.round(row.querySelector(q).getBoundingClientRect().left)));
        const right = new Set(rows.map((row) => Math.round(row.querySelector('.tabular-nums').getBoundingClientRect().right)));
        const heights = new Set(rows.map((row) => Math.round(row.getBoundingClientRect().height)));
        return { tiles: left('span[aria-hidden]').size, names: left('[data-sound-name]').size, sliders: left('[data-orientation]').size, values: right.size, heights: [...heights] };
      });
      await page.screenshot({ path: SHOTS + '/${w}-panel.png' });
      // the sheet keeps its size; if a view overflows it scrolls inside, with no native scrollbar
      const pop = s;
      const sheetBox = await box(pop);
      const scroller = s.locator('.overflow-y-auto');
      r.scrollbar = await scroller.evaluate((e) => ({ width: getComputedStyle(e).scrollbarWidth, bar: e.offsetWidth - e.clientWidth }));
      await scroller.evaluate((e) => e.scrollTo(0, e.scrollHeight));
      await page.waitForTimeout(200);
      r.sheetSame = JSON.stringify(sheetBox) === JSON.stringify(await box(pop));
      r.noHScroll = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
      await page.screenshot({ path: SHOTS + '/${w}-panel-bottom.png' });
      // Music tab: the track list (no native select), then your own file and link
      await scroller.evaluate((e) => e.scrollTo(0, 0));
      await musicTab(page);
      r.musicGroups = await s.locator('section h3').allInnerTexts();
      r.radios = await s.getByRole('radio').count();
      r.selects = await s.locator('select').count();
      r.musicSheetSame = JSON.stringify(sheetBox) === JSON.stringify(await box(pop));
      await page.screenshot({ path: SHOTS + '/${w}-panel-music.png' });
      return JSON.stringify(r);
    }`);
    const tag = w > 900 ? "desktop" : "phone";
    check(`${tag}: two tabs, Mix and Music`, r.tabs.join() === "Mix,Music", r.tabs.join());
    check(`${tag}: the Mix tab runs volume, then mix`, r.groups.join().toLowerCase() === "volume,mix", r.groups.join());
    check(`${tag}: channel rows share one grid (tiles, names, sliders, values aligned; one row height)`, r.grid.tiles === 1 && r.grid.names === 1 && r.grid.sliders === 1 && r.grid.values === 1 && r.grid.heights.length === 1 && r.grid.heights[0] <= 84, JSON.stringify(r.grid));
    check(`${tag}: the Music tab runs the lo-fi track list, then your own`, r.musicGroups.join().toLowerCase() === "lo-fi track,your own", r.musicGroups.join());
    check(`${tag}: tracks are a styled radio list, not a native select`, r.radios >= 5 && r.selects === 0, JSON.stringify({ radios: r.radios, selects: r.selects }));
    check(`${tag}: master volume on top, presets as chips, one row per channel`, r.master === 1 && r.chips >= 1 && r.rows >= 1 && r.switches === r.rows + 1, JSON.stringify({ chips: r.chips, rows: r.rows, switches: r.switches }));
    check(`${tag}: pause on breaks sits in the footer`, r.footer);
    check(`${tag}: the sheet keeps its size across scrolling and tabs, with no native scrollbar`, r.sheetSame && r.musicSheetSame && r.scrollbar.width === "none" && r.scrollbar.bar === 0, JSON.stringify(r.scrollbar));
    check(`${tag}: no sideways scroll`, r.noHScroll);
    check(`${tag}: the bar and nav don't move with the panel open`, r.moved.length === 0, r.moved.join());
  }

  // ---- the controls write the mix ----
  const c = run(`async page => {${H}
    await page.setViewportSize({ width: 1440, height: 900 });
    await fresh(page);
    await openSounds(page);
    const s = sheet(page);
    const r = {};
    const master = s.getByRole('slider', { name: 'Master volume', exact: true });
    await master.focus();
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
    r.master = (await store(page, 'nook:sounds')).master;
    await s.locator('[data-geo=channel-rain]').getByRole('switch').click();
    r.rainOff = (await store(page, 'nook:sounds')).off;
    r.yourMix = await s.getByText('Your mix').getAttribute('data-active');
    await s.locator('[data-geo=channel-rain]').getByRole('switch').click();
    r.rainBack = (await store(page, 'nook:sounds'));
    await s.locator('[data-geo=channel-fire]').getByRole('switch').click();
    r.fire = (await store(page, 'nook:sounds')).levels.fire;
    const fireSlider = s.locator('[data-geo=channel-fire]').getByRole('slider');
    await fireSlider.focus();
    await page.keyboard.press('Home');
    r.fireZero = await s.locator('[data-geo=channel-fire]').getByRole('switch').getAttribute('aria-checked');
    await musicTab(page);
    await s.getByRole('radio', { name: 'Golden Hour' }).click();
    r.track = (await store(page, 'nook:sounds')).musicTrack;
    await page.keyboard.press('ArrowDown');
    r.trackKey = (await store(page, 'nook:sounds')).musicTrack;
    await s.locator('[data-sounds-tab=mix]').click(); await page.waitForTimeout(250);
    await s.getByRole('switch', { name: 'Pause sounds on breaks', exact: true }).click();
    r.pause = (await store(page, 'nook:sounds')).pauseOnBreak;
    return JSON.stringify(r);
  }`);
  check("master volume moves with the keyboard and saves", Math.abs(c.master - 0.5) < 0.001, c.master);
  check("a channel switches off and keeps its level", c.rainOff.includes("rain"), JSON.stringify(c.rainOff));
  check("a custom mix shows as Your mix", c.yourMix === "true");
  check("switching it back on restores it", !c.rainBack.off.includes("rain") && c.rainBack.levels.rain === 0.45);
  check("switching a silent channel on gives it a level", c.fire > 0, c.fire);
  check("sliding a channel to 0 switches it off", c.fireZero === "false", c.fireZero);
  check("the music track picker saves", c.track === "golden-hour", c.track);
  check("arrow keys move through the track list", c.trackKey === "blue-hour-jazz", c.trackKey);
  check("pause on breaks saves", c.pause === true);

  // ---- the link field: invalid, valid (player in the corner, clear of the bar); fixed layout ----
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const l = run(`async page => {${H}
      await page.setViewportSize({ width: ${w}, height: ${h} });
      // headless Chromium can't play real YouTube embeds (they report an error within a second),
      // so a quiet stand-in page plays the part: this checks Nook's player, not YouTube's
      await page.route('**/www.youtube-nocookie.com/embed/jfKfPfyJRdk**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>player</title>' }));
      await fresh(page);
      await openSounds(page);
      const s = sheet(page);
      await musicTab(page);
      const field = s.getByRole('textbox', { name: 'YouTube or Spotify link' });
      const r = {};
      await field.scrollIntoViewIfNeeded();
      const rows = async () => ({ field: await box(field), file: await box(s.locator('[data-geo=own-file]')) });
      const a = await rows();
      await field.fill('not a link');
      r.invalid = await s.getByText("That isn't a YouTube or Spotify link Nook can play.").isVisible();
      r.ariaInvalid = await field.getAttribute('aria-invalid');
      r.steady = JSON.stringify(a) === JSON.stringify(await rows());
      await page.screenshot({ path: SHOTS + '/${w}-link-invalid.png' });
      await field.fill('https://www.youtube.com/watch?v=jfKfPfyJRdk');
      r.saved = (await store(page, 'nook:sounds')).musicLink;
      const player = page.locator('[data-geo=player]');
      await player.waitFor({ timeout: 5000 }).catch(() => {});
      // the same iframe element, not a remounted one that would restart the track
      const frameSrc = () => player.locator('iframe').evaluate((el) => (el.__nookTag ??= Math.random())).catch(() => null);
      const started = await frameSrc();
      await closeSheet(page);
      // music you started keeps playing when the panel closes, even with the timer idle
      r.afterClose = await player.isVisible();
      r.beforeClose = !!started;
      await page.locator('[data-geo=primary]').click();
      await page.waitForTimeout(300);
      await page.locator('[data-geo=primary]').click(); // pause: the player stays, the same iframe keeps going
      await page.waitForTimeout(300);
      r.survivesPause = (await player.isVisible()) && (await frameSrc()) === started;
      await page.locator('[data-geo=primary]').click();
      r.player = await player.isVisible();
      const pb = await player.boundingBox({ timeout: 3000 }).catch(() => null), bar = await page.locator('[data-geo=bar]').boundingBox(), nav = await page.locator('[data-geo=nav]').boundingBox();
      const overlap = (x, y) => x && y && x.x < y.x + y.width && y.x < x.x + x.width && x.y < y.y + y.height && y.y < x.y + x.height;
      r.clear = !!pb && !overlap(pb, bar) && !overlap(pb, nav);
      await page.screenshot({ path: SHOTS + '/${w}-player.png' });
      return JSON.stringify(r);
    }`);
    const tag = w > 900 ? "desktop" : "phone";
    check(`${tag}: an invalid link says so`, l.invalid && l.ariaInvalid === "true");
    check(`${tag}: the link note swaps text without moving rows`, l.steady);
    check(`${tag}: a valid link plays in the corner, keeps playing after the panel closes and through a pause, clear of the bar and nav`, l.saved.includes("jfKfPfyJRdk") && l.afterClose && l.survivesPause && l.player && l.clear, JSON.stringify(l));
  }

  // ---- the chip: mute by click and by M ----
  const m = run(`async page => {${H}
    await page.setViewportSize({ width: 1440, height: 900 });
    await fresh(page);
    const r = { start: await chip(page).getAttribute('data-state') };
    const b0 = await box(chip(page));
    await chip(page).click();
    r.clicked = [await chip(page).getAttribute('data-state'), await chip(page).getAttribute('aria-pressed'), await chip(page).innerText()];
    r.sameBox = JSON.stringify(b0) === JSON.stringify(await box(chip(page)));
    await page.keyboard.press('m');
    r.key = await chip(page).getAttribute('data-state');
    await chip(page).click();
    await page.screenshot({ path: SHOTS + '/1440-muted.png', clip: { x: 0, y: 0, width: 600, height: 80 } });
    return JSON.stringify(r);
  }`);
  check("the chip mutes on click and reads Muted", m.clicked[0] === "muted" && m.clicked[1] === "true" && m.clicked[2] === "Muted", m.clicked.join());
  check("the chip keeps its size between Sound on and Muted", m.sameBox);
  check("M toggles mute back", m.key === "on", m.key);

  // ---- sound (needs sound-core) ----
  if (!CORE) {
    for (const n of [
      "sound fades in on Start and never starts loud",
      "sound plays while the panel is open, and stops when it closes",
      "every channel at full with the window open doesn't clip",
      "a preset chip applies its mix",
      "reloading mid-focus shows Tap to resume sound; one tap resumes",
      "a channel that fails shows Couldn't load and Retry while the rest plays",
      "a link that won't embed shows Retry",
      "blocking Web Audio leaves a silent timer and Retry on the chip",
      "mute silences the mix",
      "pause on breaks silences the break",
    ]) skip(n);
  } else {
    const a = run(`async page => {${H}
      await meter(page);
      await page.setViewportSize({ width: 1440, height: 900 });
      await fresh(page);
      const r = {};
      // fade-in: quiet at first, louder a few seconds later
      await page.locator('[data-geo=primary]').click();
      await page.waitForTimeout(250);
      r.first = (await level(page)).rms;
      await page.waitForTimeout(3500);
      r.later = (await level(page)).rms;
      // mute
      await chip(page).click();
      await page.waitForTimeout(1500);
      r.muted = (await level(page)).rms;
      await chip(page).click();
      await page.waitForTimeout(3000);
      r.unmuted = (await level(page)).rms;
      // presets
      await openSounds(page);
      const chips = sheet(page).getByRole('group', { name: 'Presets' }).getByRole('button');
      const last = chips.nth((await chips.count()) - 1);
      await last.click();
      r.presetPressed = await last.getAttribute('aria-pressed');
      await closeSheet(page);
      return JSON.stringify(r);
    }`);
    check("sound fades in on Start and never starts loud", a.first < a.later * 0.6 && a.later > 0.0002, `${a.first.toFixed(4)} → ${a.later.toFixed(4)}`);
    check("mute silences the mix", a.muted < a.unmuted * 0.05 && a.unmuted > 0.0002, `${a.muted.toFixed(5)} / ${a.unmuted.toFixed(4)}`);
    check("a preset chip applies its mix", a.presetPressed === "true");

    const p = run(`async page => {${H}
      await meter(page);
      await page.setViewportSize({ width: 1440, height: 900 });
      await fresh(page);
      await openSounds(page);
      await page.waitForTimeout(2500);
      const r = { open: (await level(page)).rms };
      await closeSheet(page);
      await page.waitForTimeout(2500);
      r.closed = (await level(page)).rms;
      // every channel full, master full, window open
      const all = { v: 2, master: 1, levels: { rain: 1, fire: 1, cafe: 1, brown: 1, lofi: 1, wind: 1, train: 1, crickets: 1 }, off: [], pauseOnBreak: false, custom: 1, musicTrack: 'cat-cafe', musicLink: '' };
      await page.evaluate((all) => {
        localStorage.setItem('nook:sounds', JSON.stringify(all));
        const o = JSON.parse(localStorage.getItem('nook:objects') || '{"v":2,"byRoom":{}}');
        o.byRoom.cabin = { ...(o.byRoom.cabin || {}), window: true };
        localStorage.setItem('nook:objects', JSON.stringify(o));
      }, all);
      await page.reload();
      await page.locator('[data-geo=primary]:not([disabled])').click();
      let peak = 0;
      for (let i = 0; i < 20; i++) { await page.waitForTimeout(300); peak = Math.max(peak, (await level(page)).peak); }
      r.peak = peak;
      return JSON.stringify(r);
    }`);
    check("sound plays while the panel is open, and stops when it closes", p.open > 0.0002 && p.closed < p.open * 0.05, `${p.open.toFixed(4)} / ${p.closed.toFixed(5)}`);
    check("every channel at full with the window open doesn't clip", p.peak > 0.01 && p.peak <= 0.891, `peak ${p.peak.toFixed(3)}`);

    const t = run(`async page => {${H}
      await meter(page);
      await page.setViewportSize({ width: 1440, height: 900 });
      await fresh(page);
      await page.locator('[data-geo=primary]').click();
      await page.waitForTimeout(1500);
      await page.reload();
      await page.locator('[data-geo=sound]').waitFor();
      await page.waitForTimeout(800);
      const r = { state: await chip(page).getAttribute('data-state'), text: await chip(page).innerText() };
      await page.screenshot({ path: SHOTS + '/1440-tap-to-resume.png', clip: { x: 0, y: 0, width: 600, height: 80 } });
      await chip(page).click();
      await page.waitForTimeout(3000);
      r.after = await chip(page).getAttribute('data-state');
      r.rms = (await level(page)).rms;
      r.running = await page.evaluate(() => document.querySelector('main').dataset.status);
      return JSON.stringify(r);
    }`);
    check("reloading mid-focus shows Tap to resume sound; one tap resumes", t.state === "locked" && /Tap to resume sound/.test(t.text) && t.after === "on" && t.rms > 0.0002 && t.running === "running", JSON.stringify(t));

    const f = run(`async page => {${H}
      await meter(page);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.route('**/sounds/rain.mp3', (r) => r.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'not audio' }));
      await fresh(page);
      await page.locator('[data-geo=primary]').click();
      await openSounds(page);
      const row = sheet(page).locator('[data-geo=channel-rain]');
      await row.getByText("Couldn't load").waitFor({ timeout: 10000 }).catch(() => {});
      const r = { failed: await row.getByText("Couldn't load").isVisible(), retry: await row.getByRole('button', { name: /Retry/ }).isVisible() };
      await page.waitForTimeout(3000);
      r.others = (await level(page)).rms;
      await page.screenshot({ path: SHOTS + '/1440-channel-failed.png' });
      await page.unroute('**/sounds/rain.mp3');
      await row.getByRole('button', { name: /Retry/ }).click().catch(() => {});
      await page.waitForTimeout(3000);
      r.back = await row.getByRole('slider').isVisible();
      // a link that won't embed
      await musicTab(page);
      await sheet(page).getByRole('textbox', { name: 'YouTube or Spotify link' }).fill('https://www.youtube.com/watch?v=xxxxxxxxxxx');
      await page.waitForTimeout(6000);
      r.linkRetry = await sheet(page).getByRole('button', { name: 'Retry the link' }).isVisible();
      return JSON.stringify(r);
    }`);
    check("a channel that fails shows Couldn't load and Retry while the rest plays", f.failed && f.retry && f.others > 0.0002, JSON.stringify(f));
    check("Retry brings the channel back", f.back);
    check("a link that won't embed shows Retry", f.linkRetry);


    const k = run(`async page => {${H}
      await meter(page);
      await page.setViewportSize({ width: 1440, height: 900 });
      await fresh(page, { autoStartBreaks: true }, { v: 2, master: 0.6, levels: { rain: 0.6, fire: 0.6, cafe: 0, brown: 0, lofi: 0, wind: 0, train: 0, crickets: 0 }, off: [], pauseOnBreak: true, custom: 0.5, musicTrack: 'cat-cafe', musicLink: '' });
      await page.locator('[data-geo=primary]').click();
      await page.waitForTimeout(2500);
      const r = { focus: (await level(page)).rms };
      await page.evaluate(() => {
        const s = JSON.parse(localStorage.getItem('nook:session'));
        const end = Date.now() + 800;
        localStorage.setItem('nook:session', JSON.stringify({ ...s, endsAt: end, remaining: 800, focusedMs: s.plannedMs - 800 }));
      });
      await page.waitForFunction(() => document.querySelector('main')?.dataset.mode !== 'focus', null, { timeout: 15000 });
      await page.waitForTimeout(3500);
      r.brk = (await level(page)).rms;
      return JSON.stringify(r);
    }`);
    check("pause on breaks silences the break", k.focus > 0.0002 && k.brk < k.focus * 0.05, `${k.focus.toFixed(4)} / ${k.brk.toFixed(5)}`);

    // last: its init script stays on the page and would silence every later run
    const b = run(`async page => {${H}
      await page.addInitScript(() => { delete window.AudioContext; delete window.webkitAudioContext; });
      await page.setViewportSize({ width: 1440, height: 900 });
      await fresh(page);
      await page.locator('[data-geo=primary]').click();
      const c1 = await page.locator('[data-geo=clock]').innerText();
      await page.waitForTimeout(2200);
      const r = { ticking: c1 !== await page.locator('[data-geo=clock]').innerText(), state: await chip(page).getAttribute('data-state'), text: await chip(page).innerText() };
      await page.screenshot({ path: SHOTS + '/1440-audio-failed.png', clip: { x: 0, y: 0, width: 600, height: 80 } });
      return JSON.stringify(r);
    }`);
    check("blocking Web Audio leaves a silent timer and Retry on the chip", b.ticking && b.state === "failed" && /Retry/.test(b.text), JSON.stringify(b));
  }
} finally {
  cli("close");
}
console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
