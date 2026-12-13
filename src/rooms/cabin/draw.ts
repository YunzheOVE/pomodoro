// The Snow Cabin drawn as a linocut (PLAN §7), from the art spike's code cabin. Two still
// layers (the view through the window, and the room) are printed once per size and cached by
// the engine; the rest is printed over them every frame from the story.
import { DEFAULT_DECOR, type CabinDecor } from "../../core/decor";
import type { Layer, StoryFrame } from "../types";
import {
  BLACK, DEEP, INK, INK2, MOON, OCHRE, PAPER, RUST, box, carvedPath, clamp, cut, flames, grainTile, hatch, lerp, lightPool,
  overlayGrain, rgba, rng, sky, smoke, snow, specks, steam, type Ctx, type Pt, type Rect,
} from "../ink";
import {
  drawCabinDecorWall,
  drawCabinDecorWindow,
  drawDecorChair,
  drawDesk,
  drawHearthSlab,
  drawHearthTools,
  drawRug,
} from "./decor";
import { geometry, type Geometry } from "./layout";
import { drawPet, drawPetWarmth } from "./pet";
import { STOVE_REST } from "./story";

/** The cabin's frame: the story's numbers plus `paused` (0..1), which the view adds. */
export type CabinFrame = StoryFrame;
const v = (f: CabinFrame, k: string) => f[k] ?? 0;
/** The stove as drawn: a pause damps it down. */
const fire = (f: CabinFrame) => v(f, "stove") * (1 - 0.6 * v(f, "paused"));
const geo = (l: { w: number; h: number }) => geometry(l.w, l.h);
/**
 * How far past its resting burn the stove is: 0 left alone, 1 freshly stoked. Read before the
 * pause damping, so a stove stoked while paused still throws sparks (fewer).
 */
const blaze = (f: CabinFrame) => clamp((v(f, "stove") - STOVE_REST) / (1 - STOVE_REST), 0, 1) * (1 - 0.5 * v(f, "paused"));

/** Sparks lifting off a stoked fire: ochre and paper specks rising through the stove mouth. */
function sparks(c: Ctx, [x0, y0, x1, y1]: Rect, b: number, t: number) {
  if (b < 0.05) return;
  const w = x1 - x0, h = y1 - y0;
  c.save();
  c.beginPath();
  c.rect(x0, y0, w, h);
  c.clip();
  for (let i = 0; i < 14; i++) {
    const life = (t * (0.55 + (i % 5) * 0.09) + i * 0.137) % 1; // 0 at the coals, 1 at the top
    const px = x0 + w * (0.12 + ((i * 0.381) % 0.76)) + Math.sin(t * 4 + i * 2.3) * w * 0.04;
    const py = y1 - h * 0.15 - life * h * 0.85;
    c.globalAlpha = b * (1 - life) * 0.95;
    c.fillStyle = i % 3 ? OCHRE : PAPER;
    const r = Math.max(1, w * 0.018) * (1 - life * 0.5);
    c.fillRect(px - r / 2, py - r / 2, r, r);
  }
  c.restore();
}

// ---- the still layers ----

function drawOutside(c: Ctx, L: Geometry) {
  const [x0, y0, x1, y1] = L.win, ww = x1 - x0, wh = y1 - y0;
  c.save();
  c.beginPath();
  c.rect(x0, y0, ww, wh);
  c.clip();
  const ridge: Pt[] = [[x0 - 10, y1 - wh * 0.3], [x0 + ww * 0.18, y1 - wh * 0.64], [x0 + ww * 0.36, y1 - wh * 0.44], [x0 + ww * 0.6, y1 - wh * 0.74], [x0 + ww * 0.86, y1 - wh * 0.46], [x1 + 10, y1 - wh * 0.56], [x1 + 10, y1], [x0 - 10, y1]];
  cut(c, ridge, INK2, 5);
  hatch(c, ridge, { gap: Math.max(4, ww * 0.014), angle: 1.1, alpha: 0.32, seed: 6, dash: [10, 30] });
  for (const [k, h, i] of [[0.18, 0.64, 0], [0.6, 0.74, 1], [0.86, 0.46, 2]]) {
    const px = x0 + ww * k, py = y1 - wh * h;
    cut(c, [[px, py], [px + ww * 0.08, py + wh * 0.1], [px + ww * 0.03, py + wh * 0.08], [px - ww * 0.01, py + wh * 0.12], [px - ww * 0.04, py + wh * 0.08], [px - ww * 0.08, py + wh * 0.1]], PAPER, 7 + i);
  }
  // the snowfield, then pines standing in it
  const field: Pt[] = [[x0 - 4, y1 - wh * 0.12], [x0 + ww * 0.4, y1 - wh * 0.16], [x1 + 4, y1 - wh * 0.1], [x1 + 4, y1], [x0 - 4, y1]];
  cut(c, field, "#d9d3c4", 9);
  const r = rng(8);
  for (let i = 0; i < 16; i++) {
    const px = x0 + r() * ww, base = y1 - wh * (0.05 + r() * 0.08), h = wh * (0.18 + r() * 0.24), w = h * 0.42;
    const tree: Pt[] = [[px, base - h], [px + w * 0.28, base - h * 0.55], [px + w * 0.18, base - h * 0.55], [px + w / 2, base], [px - w / 2, base], [px - w * 0.18, base - h * 0.55], [px - w * 0.28, base - h * 0.55]];
    cut(c, tree, i % 3 ? INK : DEEP, 20 + i);
    hatch(c, tree, { gap: Math.max(3, w * 0.12), angle: -0.9, alpha: 0.28, seed: 40 + i, dash: [6, 14] });
    cut(c, [[px, base - h], [px + w * 0.12, base - h * 0.78], [px - w * 0.12, base - h * 0.78]], PAPER, 60 + i);
  }
  c.restore();
}

function drawWall(c: Ctx, L: Geometry, logH: number) {
  const { W, floorY } = L;
  c.fillStyle = INK;
  c.fillRect(0, 0, W, L.H);
  // log wall: rounded timbers, each with a gouged highlight along its top and a few knots
  const r = rng(3);
  for (let y = -logH * 0.4, i = 0; y < floorY; y += logH, i++) {
    cut(c, box(-10, y + 1.5, W + 10, y + logH - 1.5), i % 2 ? "#262d5a" : INK2, 100 + i);
    hatch(c, box(-10, y + logH * 0.5, W + 10, y + logH - 2), { gap: logH / 5, alpha: 0.16, width: 1, seed: 120 + i, broken: 0.45, dash: [20, 90] });
    hatch(c, box(-10, y + 2, W + 10, y + logH * 0.32), { gap: logH / 7, alpha: 0.32, width: 1.1, seed: 140 + i, broken: 0.3, dash: [30, 120] });
    c.fillStyle = BLACK;
    c.fillRect(0, y + logH - 2, W, 2.5);
    if (i % 2) {
      const kx = r() * W, ky = y + logH * 0.55, kr = logH * (0.08 + r() * 0.06);
      c.strokeStyle = rgba(PAPER, 0.18);
      c.lineWidth = 1;
      c.beginPath();
      c.ellipse(kx, ky, kr * 1.8, kr, 0, 0, 7);
      c.stroke();
    }
  }
  const beam = box(-10, 0, W + 10, L.H * (L.tall ? 0.035 : 0.06));
  cut(c, beam, "#3a2219", 90, 2);
  hatch(c, beam, { gap: 5, alpha: 0.25, seed: 91, dash: [30, 80] });
}

function drawWindowFrame(c: Ctx, L: Geometry, logH: number, decor: CabinDecor) {
  // cut out, then (when curtains are off) the cut log ends either side, the frame and the sill
  // (the sashes move, so the frame layer draws them)
  const [x0, y0, x1, y1] = L.win, ww = x1 - x0, fw = L.frameW;
  c.save();
  c.globalCompositeOperation = "destination-out";
  c.fillRect(x0, y0, ww, y1 - y0);
  c.restore();
  if (decor.curtains === "off") {
    for (let y = y0 + logH * 0.5; y < y1; y += logH) {
      for (const ex of [x0 - fw * 1.3, x1 + fw * 1.3]) {
        c.fillStyle = "#c98a3e";
        c.beginPath();
        c.ellipse(ex, y, logH * 0.32, logH * 0.42, 0, 0, 7);
        c.fill();
        c.strokeStyle = "#7a4f1d";
        c.lineWidth = 1.2;
        c.beginPath();
        c.ellipse(ex, y, logH * 0.18, logH * 0.24, 0, 0, 7);
        c.stroke();
      }
    }
  }
  c.save();
  carvedPath(c, [[x0 - fw, y0 - fw], [x1 + fw, y0 - fw], [x1 + fw, y1], [x0 - fw, y1]], 130);
  c.rect(x1, y0, -ww, y1 - y0); // the hole, wound the other way
  c.fillStyle = OCHRE;
  c.fill("evenodd");
  c.restore();
  const sill = box(x0 - fw * 2.2, y1, x1 + fw * 2.2, y1 + fw * 1.4);
  cut(c, sill, "#c98a3e", 140, 2);
  hatch(c, sill, { gap: 4, color: "#7a4f1d", alpha: 0.6, seed: 141 });
}

function drawFloor(c: Ctx, L: Geometry, decor: CabinDecor) {
  const { W, H, floorY } = L;
  const floor = box(-10, floorY, W + 10, H + 10);
  cut(c, floor, "#171c38", 150);
  for (let y = floorY + 6, i = 0; y < H; i++, y += 8 + i * i * 1.6) {
    c.strokeStyle = BLACK;
    c.lineWidth = 1.4 + i * 0.3;
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(W, y + Math.sin(i) * 2);
    c.stroke();
  }
  // Subtle perspective floorboard seams
  c.strokeStyle = rgba(BLACK, 0.6);
  c.lineWidth = 1.2;
  for (let k = 0; k < 7; k++) {
    const px = W * (0.08 + k * 0.14);
    c.beginPath();
    c.moveTo(px, floorY);
    c.lineTo(px + (px - W * 0.5) * 0.28, H);
    c.stroke();
  }
  hatch(c, floor, { gap: 9, alpha: 0.12, seed: 151, dash: [20, 80] });
  c.fillStyle = BLACK;
  c.fillRect(0, floorY - 2, W, 4);
  if (decor.hearthTools) drawHearthSlab(c, L);
  drawRug(c, L, decor.rug);
}

function drawStove(c: Ctx, L: Geometry) {
  const [sx, sy] = L.stove, s = L.s;
  for (const lx of [-0.42, 0.34]) cut(c, box(sx + s * lx, sy - s * 0.25, sx + s * (lx + 0.08), sy), DEEP, 170, 1.5);
  const pipe = box(sx - s * 0.11, 0, sx + s * 0.11, sy - s * 1.45);
  cut(c, pipe, DEEP, 171, 2);
  hatch(c, pipe, { gap: 4, angle: Math.PI / 2, alpha: 0.22, seed: 172 });
  for (let k = 1; k < 4; k++) c.fillRect(sx - s * 0.13, (sy - s * 1.45) * (k / 4), s * 0.26, 3);
  const belly: Pt[] = [];
  for (let k = 0; k <= 16; k++) {
    const a = (k / 16) * Math.PI;
    belly.push([sx + Math.cos(a) * s * (0.55 + 0.08 * Math.sin(a)), sy - s * 0.82 - Math.sin(a) * s * 0.55]);
  }
  for (let k = 0; k <= 16; k++) {
    const a = Math.PI + (k / 16) * Math.PI;
    belly.push([sx + Math.cos(a) * s * 0.55, sy - s * 0.82 - Math.sin(a) * s * 0.6]);
  }
  cut(c, belly, DEEP, 173, 2.2);
  hatch(c, belly, { gap: Math.max(3, s * 0.05), angle: Math.PI / 2, alpha: 0.2, seed: 174, dash: [10, 30] });
  cut(c, box(sx - s * 0.66, sy - s * 1.42, sx + s * 0.66, sy - s * 1.34), "#0c0f22", 175, 1.8);
  cut(c, box(sx - s * 0.6, sy - s * 0.3, sx + s * 0.6, sy - s * 0.22), "#0c0f22", 176, 1.8);
  const [m0, m1, m2, m3] = L.mouth, pad = s * 0.07;
  cut(c, box(m0 - pad, m1 - pad, m2 + pad, m3 + pad), "#232a52", 177, 1.6);
  c.fillStyle = "#0c0f22";
  c.fillRect(m0, m1, m2 - m0, m3 - m1);
  c.fillStyle = rgba(PAPER, 0.5);
  for (const [px, py] of [[m0 - pad * 0.5, m1 - pad * 0.5], [m2 + pad * 0.5, m1 - pad * 0.5], [m0 - pad * 0.5, m3 + pad * 0.5], [m2 + pad * 0.5, m3 + pad * 0.5]]) {
    c.beginPath();
    c.arc(px, py, Math.max(1.2, s * 0.018), 0, 7);
    c.fill();
  }
  // kettle
  const kettle: Pt[] = [[sx - s * 0.3, sy - s * 1.42], [sx + s * 0.3, sy - s * 1.42], [sx + s * 0.22, sy - s * 1.7], [sx - s * 0.22, sy - s * 1.7]];
  cut(c, kettle, RUST, 180, 1.8);
  hatch(c, kettle, { gap: 3.5, alpha: 0.3, seed: 181, dash: [6, 12] });
  c.strokeStyle = BLACK;
  c.lineWidth = Math.max(1.5, s * 0.03);
  c.beginPath();
  c.moveTo(sx + s * 0.25, sy - s * 1.55);
  c.lineTo(L.spout[0], L.spout[1]);
  c.moveTo(sx - s * 0.16, sy - s * 1.7);
  c.quadraticCurveTo(sx, sy - s * 1.95, sx + s * 0.16, sy - s * 1.7);
  c.stroke();
  // log basket: split logs with ochre end grain
  const bx = sx + s * 0.95, by = sy;
  cut(c, box(bx, by - s * 0.32, bx + s * 0.9, by), "#3a2219", 185, 1.6);
  for (let k = 0; k < 5; k++) {
    const ex = bx + s * (0.18 + (k % 3) * 0.27), ey = by - s * (0.42 + Math.floor(k / 3) * 0.2), er = s * 0.12;
    c.fillStyle = "#c98a3e";
    c.beginPath();
    c.arc(ex, ey, er, 0, 7);
    c.fill();
    c.strokeStyle = BLACK;
    c.lineWidth = 1.4;
    c.stroke();
    c.strokeStyle = "#7a4f1d";
    c.lineWidth = 1;
    c.beginPath();
    c.arc(ex, ey, er * 0.55, 0, 7);
    c.stroke();
  }
}

function drawRoom(c: Ctx, L: Geometry, decor: CabinDecor) {
  const logH = clamp(L.H * (L.tall ? 0.034 : 0.056), 14, 64);
  drawWall(c, L, logH);
  drawCabinDecorWall(c, L, decor);
  drawWindowFrame(c, L, logH, decor);
  drawCabinDecorWindow(c, L, decor);
  drawFloor(c, L, decor);
  if (decor.hearthTools) drawHearthTools(c, L);
  drawStove(c, L);
  drawDesk(c, L, decor.desk);
  drawDecorChair(c, L, decor.chair);
  specks(c, L.W, L.H, 77, Math.round((L.W * L.H) / 900));
}

// ---- the frame layers ----

/** The two sashes: the left one fixed, the right one swinging in on its hinge as the window opens. */
function drawSashes(c: Ctx, L: Geometry, open: number, drift: number, t: number) {
  const [x0, y0, x1, y1] = L.win, wh = y1 - y0, ww = x1 - x0, mx = (L.panes[0][2] + L.panes[1][0]) / 2, my = (L.panes[0][3] + L.panes[2][1]) / 2;
  const bar = Math.max(3, ww * 0.016);
  // drift climbing the sill, higher where the open window lets snow in
  const dh = wh * (0.07 * drift + 0.04 * open);
  cut(c, [[x0 + ww * 0.02, y1], [x0 + ww * 0.2, y1 - dh], [x0 + ww * 0.45, y1 - dh * 0.45], [x0 + ww * 0.72, y1 - dh * 1.25], [x1 - ww * 0.02, y1]], PAPER, 300);
  // glass sheen on the closed panes: two short carved glints
  c.save();
  c.globalAlpha = 0.18;
  for (const [a, b, cc, d] of open > 0.05 ? [L.panes[0], L.panes[2]] : L.panes) {
    hatch(c, box(a + (cc - a) * 0.08, b + (d - b) * 0.1, a + (cc - a) * 0.36, b + (d - b) * 0.5), { gap: 9, angle: -0.8, alpha: 1, width: 1.2, seed: Math.round(a + b), broken: 0.4, dash: [10, 18] });
  }
  c.restore();
  // the fixed left sash
  c.fillStyle = OCHRE;
  c.fillRect(mx - bar / 2, y0, bar, wh);
  c.fillRect(x0, my - bar / 2, mx - x0, bar);
  // the right sash, hinged at the frame: as it opens its free edge comes toward you
  const k = clamp(open), free = lerp(mx, x1 - (x1 - mx) * 0.3, k), lift = wh * 0.07 * k;
  const quad: Pt[] = [[x1, y0], [free, y0 - lift], [free, y1 + lift], [x1, y1]];
  if (k > 0.02) {
    c.save();
    c.beginPath();
    quad.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fillStyle = rgba(MOON, 0.14);
    c.fill();
    hatch(c, quad, { gap: 8, angle: -0.8, alpha: 0.22, width: 1.1, seed: 320, broken: 0.5, dash: [10, 20] });
    c.restore();
  }
  c.strokeStyle = OCHRE;
  c.lineWidth = bar * (1 + 0.5 * k);
  c.lineJoin = "round";
  c.beginPath();
  quad.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.moveTo(free, my);
  c.lineTo(x1, my);
  c.stroke();
  if (k > 0.05) {
    // snow blowing in through the gap, settling toward the floor
    c.fillStyle = PAPER;
    const n = Math.round(36 * k), s = Math.max(1.2, ww / 240);
    for (let i = 0; i < n; i++) {
      const life = (t * (0.18 + (i % 5) * 0.03) + i * 0.137) % 1;
      const x = lerp(mx + (x1 - mx) * ((i * 0.37) % 1), mx - ww * 0.5, life) + Math.sin(t * 1.7 + i) * 6;
      const y = lerp(y0 + wh * ((i * 0.61) % 1), y1 + wh * 0.6, life * life);
      c.globalAlpha = 0.85 * (1 - life);
      c.fillRect(x, y, s * (1 + (i % 2)), s * (1 + (i % 2)));
    }
    c.globalAlpha = 1;
  }
}

const grain = new WeakMap<object, CanvasPattern>();
function grainFor(c: CanvasRenderingContext2D) {
  let p = grain.get(c);
  if (!p) {
    p = c.createPattern(grainTile(), "repeat")!;
    grain.set(c, p);
  }
  return p;
}

export const layers: Layer<CabinFrame>[] = [
  {
    id: "sky",
    still: false,
    motion: false,
    draw: (c, f, _t, l) => sky(c, geo(l).win, v(f, "night"), v(f, "moon")),
  },
  { id: "outside", still: true, motion: false, draw: (c, _f, _t, l) => drawOutside(c, geo(l)) },
  {
    id: "snow",
    still: false,
    motion: true,
    draw: (c, f, t, l) => snow(c, geo(l).panes, geo(l).win, v(f, "snow"), t / 1000),
  },
  // The sashes, the drift on the sill and the snow blowing in sit behind the room layer, which
  // has the window cut out of it: the curtains, the sill decor and the lantern on the desk stay
  // in front of the window instead of being buried under drift and swinging glass.
  {
    id: "sashes",
    still: false,
    motion: true,
    draw: (c, f, t, l) => drawSashes(c, geo(l), v(f, "windowOpen"), v(f, "drift"), t / 1000),
  },
  { id: "room", still: true, motion: false, draw: (c, _f, _t, l) => drawRoom(c, geo(l), l.decor ?? DEFAULT_DECOR) },
  {
    id: "pet",
    still: false,
    motion: true,
    draw: (c, f, t, l) => drawPet(c, geo(l), f, t / 1000),
  },
  {
    id: "night",
    still: false,
    motion: false,
    draw: (c, f, _t, l) => {
      // night falls over the room; a bright stove holds some of it back
      c.save();
      c.globalCompositeOperation = "multiply";
      c.fillStyle = rgba("#0b0e22", lerp(0.08, 0.5, v(f, "night")) * (1 - 0.35 * fire(f)));
      c.fillRect(0, 0, l.w, l.h);
      c.restore();
    },
  },
  {
    id: "moonlight",
    still: false,
    motion: false,
    draw: (c, f, _t, l) => {
      // the window's shape laid on the floor in moonlight, stronger with the window open
      const L = geo(l), k = v(f, "moon") * v(f, "window") * 1.6;
      if (k < 0.01) return;
      const [x0, , x1] = L.win, ww = x1 - x0, fy = L.floorY, H = L.H, dx = -ww * 0.5;
      const pool: Pt[] = [[x0 + dx * 0.4, fy + (H - fy) * 0.08], [x1 + dx * 0.4, fy + (H - fy) * 0.08], [x1 + dx, H], [x0 + dx * 1.4, H]];
      c.save();
      c.globalCompositeOperation = "screen";
      c.globalAlpha = 0.2 * Math.min(1, k);
      cut(c, pool, MOON, 310);
      hatch(c, pool, { gap: 5, color: MOON, alpha: 0.6, seed: 311, dash: [10, 30] });
      c.restore();
    },
  },
  {
    id: "stove",
    still: false,
    motion: true,
    draw: (c, f, t, l) => {
      const L = geo(l), [m0, m1, m2, m3] = L.mouth, k = fire(f), b = blaze(f), ts = t / 1000;
      lightPool(c, (m0 + m2) / 2, (m1 + m3) / 2, L.u * (L.tall ? 0.42 : 0.3) * (1 + 0.35 * b), 0.8, k, 400);
      // a stoked fire throws a second, warmer pool across the floor in front of the stove
      lightPool(c, (m0 + m2) / 2, L.floorY, L.u * (L.tall ? 0.36 : 0.26), 0.35, b, 401, RUST);
      flames(c, L.mouth as Rect, k, ts);
      sparks(c, L.mouth as Rect, b, ts);
      steam(c, L.spout[0], L.spout[1], v(f, "steam") * (1 - v(f, "paused")), ts, L.u);
      if (v(f, "steam") > 0.5) steam(c, L.spout[0] + L.u * 0.004, L.spout[1] - L.u * 0.006, (v(f, "steam") - 0.5) * 1.6, ts + 1.3, L.u);
      smoke(c, (m0 + m2) / 2, m1 - L.s * 0.1, v(f, "paused"), ts, L.u);
    },
  },
  {
    id: "lantern",
    still: false,
    motion: true,
    draw: (c, f, t, l) => {
      const L = geo(l), [g0, g1, g2, g3] = L.lanternGlass, k = v(f, "lantern"), flicker = 1 - 0.06 * Math.sin(t / 130) * Math.sin(t / 370);
      c.fillStyle = k > 0.05 ? `rgb(${Math.round(lerp(74, 255, k))},${Math.round(lerp(74, 212, k))},${Math.round(lerp(106, 138, k))})` : "#4a4a6a";
      c.fillRect(g0, g1, g2 - g0, g3 - g1);
      c.fillStyle = BLACK;
      c.fillRect((g0 + g2) / 2 - 0.75, g1, 1.5, g3 - g1);
      lightPool(c, (g0 + g2) / 2, (g1 + g3) / 2, L.u * (L.tall ? 0.2 : 0.12), 0.9, k * flicker, 410);
    },
  },
  {
    id: "pet-warmth",
    still: false,
    motion: true,
    draw: (c, f, t, l) => drawPetWarmth(c, geo(l), f, t / 1000),
  },
  {
    id: "grain",
    still: false,
    motion: false,
    draw: (c, _f, _t, l) => overlayGrain(c, grainFor(c as CanvasRenderingContext2D), l.w, l.h, 0.14),
  },
];
