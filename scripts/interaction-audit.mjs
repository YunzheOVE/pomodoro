// Interaction audit (headless): opens every view (the room idle and running, each sheet and
// tab, every Decor category, the mode menu) and goes through every visible control, checking
// what the owner's craft rules ask of it:
//   - cursor     a clickable control shows the pointer, a text field the text cursor
//   - hover      hovering visibly changes the control (or something inside it)
//   - focus      keyboard focus shows a visible ring or change
//   - press      a plain button reacts while held down (scale, fill)
//   - size       the hit area is at least 24 × 24 px
// It reports what it found and exits 1 if any control fails cursor, hover or focus. Press is
// reported but not failed (some controls react through what they open instead).
//
//   node scripts/interaction-audit.mjs [--base http://localhost:3100] [--width 1440 --height 900]
import { mkdirSync, writeFileSync } from "node:fs";
import { baseFrom, session } from "./pw.mjs";

const args = process.argv.slice(2);
const base = baseFrom(args);
const num = (flag, d) => (args.includes(flag) ? Number(args[args.indexOf(flag) + 1]) : d);
const W = num("--width", 1440), Hh = num("--height", 900);
const OUT = "docs/screenshots/audit";
mkdirSync(OUT, { recursive: true });
const { cli, run } = session("interaction-audit");

// Runs inside the page: audits every control under `root` and returns one record per control.
const AUDIT = `
  async function audit(page, view, rootSel) {
    const handles = await page.$$(rootSel + ' :is(button, a[href], input:not([type=hidden]), textarea, select, [role=button], [role=radio], [role=switch], [role=tab], [role=menuitem], [role=menuitemradio], [role=checkbox], [role=slider], [data-object])');
    const out = [];
    for (const h of handles) {
      const info = await h.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const hidden = r.width < 2 || r.height < 2 || cs.visibility === 'hidden' || el.closest('[inert],[aria-hidden=true]') || el.type === 'file';
        let o = el; let faded = false;
        for (; o; o = o.parentElement) if (parseFloat(getComputedStyle(o).opacity) < 0.05) faded = true;
        const labelled = el.getAttribute('aria-labelledby') && document.getElementById(el.getAttribute('aria-labelledby'))?.textContent;
        const forLabel = el.id && document.querySelector('label[for="' + el.id + '"]')?.textContent;
        const name = (el.getAttribute('aria-label') || labelled || forLabel || el.textContent || el.getAttribute('placeholder') || el.title || el.tagName).trim().replace(/\\s+/g, ' ').slice(0, 40);
        const role = el.getAttribute('role') || el.tagName.toLowerCase() + (el.type && el.tagName === 'INPUT' ? ':' + el.type : '');
        const disabled = el.disabled || el.getAttribute('aria-disabled') === 'true' || el.hasAttribute('data-disabled');
        // the chosen tab, radio or chip already shows its state; it needs no hover change
        const selected = ['aria-selected', 'aria-checked', 'aria-pressed'].some((a) => el.getAttribute(a) === 'true') || el.hasAttribute('data-checked') || el.hasAttribute('data-active');
        return { skip: !!hidden || faded, name, role, disabled, selected, w: Math.round(r.width), h: Math.round(r.height), popup: el.hasAttribute('aria-haspopup') };
      });
      if (info.skip) continue;
      // a slider is touched on its track, so hover the whole control (where the cursor lands)
      const slider = info.role === 'slider' || info.role === 'input:range';
      const target = slider ? (await h.evaluateHandle((el) => el.closest('[data-base-ui-slider-control]') ?? el.parentElement)).asElement() : h;
      const snap = () => h.evaluate((el) => {
        const host = el.type === 'range' || el.getAttribute('role') === 'slider' ? (el.closest('[data-base-ui-slider-control]') ?? el.parentElement) : el;
        // the parent too: a list row may highlight as a whole when its button is hovered
        const nodes = [host.parentElement, host, ...host.querySelectorAll('*')].filter(Boolean).slice(0, 40);
        const props = ['background-color', 'color', 'border-top-color', 'box-shadow', 'opacity', 'scale', 'transform', 'translate', 'outline-style', 'outline-width', 'outline-color', 'filter', 'text-decoration-line', 'font-weight'];
        const one = (cs) => props.map((p) => cs.getPropertyValue(p)).join('|');
        return nodes.map((n) => one(getComputedStyle(n)) + '#' + one(getComputedStyle(n, '::after')) + '#' + one(getComputedStyle(n, '::before'))).join('\\n');
      });
      await page.mouse.move(2, 2);
      await h.evaluate((el) => el.blur());
      await target.scrollIntoViewIfNeeded().catch(() => {});
      await page.waitForTimeout(260);
      const rest = await snap();
      const box = await target.boundingBox();
      if (!box) continue;
      if (slider) { info.w = Math.round(box.width); info.h = Math.round(box.height); }
      const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
      await page.mouse.move(cx, cy);
      await page.waitForTimeout(320);
      const hovered = await snap();
      const cursor = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? getComputedStyle(e).cursor : 'none'; }, [cx, cy]);
      let pressed = null;
      const plainButton = (info.role === 'button' || info.role === 'a') && !info.popup && !info.disabled;
      if (plainButton) {
        await page.mouse.down();
        await page.waitForTimeout(90);
        pressed = (await snap()) !== hovered;
        await page.mouse.move(2, 2); // leave before releasing, so nothing is clicked
        await page.mouse.up();
      }
      await page.mouse.move(2, 2);
      await page.waitForTimeout(260);
      // a key press first, so the browser treats the focus as keyboard focus (:focus-visible)
      await page.keyboard.press('Shift');
      await h.evaluate((el) => el.focus({ focusVisible: true }));
      await page.waitForTimeout(260);
      const focusedOk = await h.evaluate((el) => document.activeElement === el || el.contains(document.activeElement));
      const focused = await snap();
      await h.evaluate((el) => el.blur());
      const text = /^(input:(text|url|search|email|number)|textarea|input:)$/.test(info.role) || info.role === 'input:text';
      out.push({
        view, ...info, cursor,
        hover: hovered !== rest,
        focus: !focusedOk ? 'unfocusable' : focused !== rest,
        press: pressed,
        cursorOk: info.disabled || (text ? cursor === 'text' : cursor === 'pointer' || cursor === 'grab'),
      });
    }
    await page.mouse.move(2, 2);
    return out;
  }
`;

cli("open", `${base}/`);
let report = [];
try {
  report = run(`async page => {${AUDIT}
    const BASE = ${JSON.stringify(base)};
    await page.setViewportSize({ width: ${W}, height: ${Hh} });
    await page.goto(BASE + '/icon.svg');
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem('nook:meta', JSON.stringify({ v: 2, migratedAt: Date.now(), from: 'fresh' })); });
    await page.goto(BASE + '/');
    await page.locator('[data-geo=primary]:not([disabled])').waitFor();
    await page.waitForTimeout(800);
    const all = [];
    const shot = (n) => page.screenshot({ path: ${JSON.stringify(OUT)} + '/${W}-' + n + '.png' });
    const sheet = page.getByRole('dialog');
    const open = async (id) => { await page.locator('[data-geo=nav-' + id + ']').click(); await page.waitForTimeout(450); };
    const close = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(400); };

    // tasks first, so the lists have rows to audit
    await open('tasks');
    for (const t of ['Outline chapter 3', 'Read the two papers']) { await sheet.getByLabel('Add a task').fill(t); await page.keyboard.press('Enter'); }
    await page.waitForTimeout(200);
    all.push(...await audit(page, 'sheet: tasks', '[role=dialog]')); await shot('tasks');
    await close();

    all.push(...await audit(page, 'room: idle', 'main')); await shot('idle');
    await page.locator('[data-geo=mode]').click(); await page.waitForTimeout(300);
    all.push(...await audit(page, 'mode menu', '[role=menu]'));
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);

    await open('sounds');
    all.push(...await audit(page, 'sheet: sounds / mix', '[role=dialog]')); await shot('sounds-mix');
    await sheet.locator('[data-sounds-tab=music]').click(); await page.waitForTimeout(300);
    all.push(...await audit(page, 'sheet: sounds / music', '[role=dialog]')); await shot('sounds-music');
    await sheet.locator('[data-sounds-tab=mix]').click();
    await close();
    await open('day'); all.push(...await audit(page, 'sheet: day', '[role=dialog]')); await shot('day'); await close();
    await open('settings');
    for (const t of ['timer', 'session', 'alerts']) {
      await sheet.locator('[data-settings-tab=' + t + ']').click(); await page.waitForTimeout(300);
      all.push(...await audit(page, 'sheet: settings / ' + t, '[role=dialog]')); await shot('settings-' + t);
    }
    await sheet.locator('[data-settings-tab=timer]').click();
    await close();

    await open('decor');
    for (const c of ['presets', 'pet', 'chair', 'rug', 'desk', 'curtains', 'leftWall', 'rightWall', 'sill', 'hearth']) {
      await page.locator('[data-decor-cat=' + c + ']').click(); await page.waitForTimeout(250);
      all.push(...await audit(page, 'decor: ' + c, '[data-decor-tray]'));
    }
    await shot('decor');
    await page.getByRole('button', { name: 'Done', exact: true }).click(); await page.waitForTimeout(400);

    // running: the same room with the timer under way (the faded header wakes when hovered)
    await page.locator('[data-geo=primary]').click(); await page.waitForTimeout(500);
    all.push(...await audit(page, 'room: running', 'main')); await shot('running');
    // dedupe controls that look the same in several views (e.g. the same tab in each category)
    return JSON.stringify(all);
  }`);
} finally {
  cli("close");
}

writeFileSync(`${OUT}/${W}-audit.json`, JSON.stringify(report, null, 1));
const issues = (r) => [
  !r.cursorOk && `cursor is "${r.cursor}"`,
  !r.disabled && !r.selected && !r.hover && "no hover change",
  !r.disabled && r.focus !== true && (r.focus === "unfocusable" ? "can't take focus" : "no visible focus"),
  r.press === false && "no press feedback",
  (r.w < 24 || r.h < 24) && `small target ${r.w}×${r.h}`,
].filter(Boolean);
const seen = new Set();
let fails = 0;
console.log(`Audited ${report.length} controls across ${new Set(report.map((r) => r.view)).size} views at ${W}×${Hh}\n`);
for (const r of report) {
  const list = issues(r);
  if (!list.length) continue;
  const key = `${r.role}|${r.name}|${list.join()}`;
  if (seen.has(key)) continue; // the same control flagged in several views
  seen.add(key);
  if (list.some((x) => !x.startsWith("no press") && !x.startsWith("small"))) fails++;
  console.log(`${r.view.padEnd(26)} ${r.role.padEnd(12)} ${JSON.stringify(r.name).padEnd(44)} ${list.join("; ")}`);
}
console.log(fails ? `\nFAIL: ${fails} control(s) miss cursor, hover or focus` : "\nPASS: every control shows the pointer, reacts to hover and shows focus");
process.exit(fails ? 1 : 0);
