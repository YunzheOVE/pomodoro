// Modular linocut furniture & wall decor for the Snow Cabin (rendered inside the cached still
// `room` layer so switching pieces has zero per-frame performance cost).
import type { CabinDecor, ChairStyle, CurtainStyle, DeskStyle, LeftWallStyle, RightWallStyle, RugStyle, SillStyle } from "../../core/decor.ts";
import { BLACK, DEEP, INK, INK2, OCHRE, PAPER, RUST, box, clamp, cut, hatch, lerp, rgba, type Ctx, type Pt } from "../ink.ts";
import type { Geometry } from "./layout.ts";

// ---- Architectural extras (baseboard, timber posts/rafters, evergreen pine garland) ----

export function drawBaseboard(c: Ctx, L: Geometry) {
  const bh = clamp(L.H * 0.015, 8, 16);
  cut(c, box(-10, L.floorY - bh, L.W + 10, L.floorY), "#2d1c16", 94, 1.4);
}

export function drawGarlandAndBeams(c: Ctx, L: Geometry) {
  const { W, H, floorY, tall } = L;
  const beamBot = H * (tall ? 0.035 : 0.06);
  const postW = clamp(W * (tall ? 0.045 : 0.028), 14, 42);
  const brace = clamp(W * (tall ? 0.11 : 0.072), 34, 108);

  // Heavy corner timber posts & diagonal rafters
  cut(c, box(-2, beamBot - 2, postW, floorY + 18), "#3a2219", 600, 2);
  cut(c, box(W - postW, beamBot - 2, W + 2, floorY + 18), "#3a2219", 601, 2);
  cut(c, [[postW, beamBot], [postW + brace, beamBot], [postW, beamBot + brace]], "#3a2219", 602, 2);
  cut(c, [[W - postW, beamBot], [W - postW - brace, beamBot], [W - postW, beamBot + brace]], "#3a2219", 603, 2);

  // Evergreen pine garland with ochre dried-orange slices & rust berries along the top beam
  const segs = tall ? 3 : 5;
  const span = W - postW * 2;
  const segW = span / segs;
  const sag = clamp(H * (tall ? 0.026 : 0.044), 16, 42);
  const thick = clamp(L.u * 0.007, 5, 10);

  for (let i = 0; i < segs; i++) {
    const xA = postW + i * segW;
    const xB = xA + segW;
    const midX = (xA + xB) / 2;
    c.strokeStyle = BLACK;
    c.lineWidth = thick + 3;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(xA, beamBot + 2);
    c.quadraticCurveTo(midX, beamBot + sag, xB, beamBot + 2);
    c.stroke();

    c.strokeStyle = "#2d5945";
    c.lineWidth = thick;
    c.stroke();

    // Ochre dried-orange slice at swag bottom + rust berries
    const dipY = beamBot + sag * 0.56;
    const r = clamp(thick * 0.62, 3.5, 6);
    c.fillStyle = OCHRE;
    c.strokeStyle = BLACK;
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(midX, dipY, r, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    c.fillStyle = RUST;
    for (const dx of [-segW * 0.18, segW * 0.18]) {
      c.beginPath();
      c.arc(midX + dx, dipY - sag * 0.16, r * 0.65, 0, Math.PI * 2);
      c.fill();
    }
  }
}

// ---- Hearth stone slab & fireside tools ----

export function drawHearthSlab(c: Ctx, L: Geometry) {
  const [sx, sy] = L.stove;
  const s = L.s;
  const depth = clamp((L.H - L.floorY) * (L.tall ? 0.12 : 0.19), 22, 48);
  const slab: Pt[] = [
    [sx - s * 0.92, sy + 1],
    [sx + s * 1.94, sy + 1],
    [sx + s * 2.12, sy + depth],
    [sx - s * 1.08, sy + depth],
  ];
  cut(c, slab, "#2a304d", 155, 1.8);
  hatch(c, slab, { gap: 6, alpha: 0.16, seed: 156, dash: [8, 22] });
  c.strokeStyle = rgba(BLACK, 0.7);
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(sx + s * 0.6, sy + 1);
  c.lineTo(sx + s * 0.68, sy + depth);
  c.stroke();
}

export function drawHearthTools(c: Ctx, L: Geometry) {
  const [sx, sy] = L.stove;
  const s = L.s;
  const fx = sx - s * 0.82;
  if (fx < 12) return;
  const fy = sy + 6;
  const h = s * 0.72;
  cut(c, box(fx - s * 0.09, fy - s * 0.04, fx + s * 0.09, fy), DEEP, 187, 1.4);
  c.strokeStyle = BLACK;
  c.lineWidth = Math.max(2, s * 0.02);
  c.beginPath();
  c.moveTo(fx, fy - s * 0.04);
  c.lineTo(fx, fy - h);
  c.stroke();
  c.strokeStyle = "#4d5678";
  c.lineWidth = Math.max(1.4, s * 0.014);
  c.beginPath();
  c.moveTo(fx - s * 0.045, fy - s * 0.09);
  c.lineTo(fx - s * 0.032, fy - h * 0.88);
  c.moveTo(fx + s * 0.045, fy - s * 0.09);
  c.lineTo(fx + s * 0.032, fy - h * 0.88);
  c.stroke();
  c.fillStyle = OCHRE;
  c.strokeStyle = BLACK;
  c.lineWidth = 1.2;
  const hr = Math.max(2.4, s * 0.026);
  for (const [dx, dy] of [[-s * 0.032, h * 0.89], [0, h * 1.02], [s * 0.032, h * 0.89]]) {
    c.beginPath();
    c.arc(fx + dx, fy - dy, hr, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }
}

// ---- Rugs (Fringed, Braided Oval, Layered) ----

export function drawRug(c: Ctx, L: Geometry, style: RugStyle) {
  const { W, H, floorY, tall } = L;
  const rx = tall ? W * 0.5 : W * 0.535;
  const ry = floorY + (H - floorY) * (tall ? 0.39 : 0.55);
  const rw = tall ? W * 0.43 : W * 0.255;
  const rh = (H - floorY) * (tall ? 0.24 : 0.35);

  if (style === "oval") {
    c.save();
    c.fillStyle = "#8f3d2c";
    c.strokeStyle = BLACK;
    c.lineWidth = 2.2;
    c.beginPath();
    c.ellipse(rx, ry, rw * 1.02, rh * 1.04, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    c.strokeStyle = rgba(OCHRE, 0.52);
    c.lineWidth = clamp(rh * 0.09, 4, 8);
    c.beginPath();
    c.ellipse(rx, ry, rw * 0.86, rh * 0.84, 0, 0, Math.PI * 2);
    c.stroke();

    c.strokeStyle = rgba(PAPER, 0.45);
    c.lineWidth = clamp(rh * 0.055, 2.5, 5);
    c.setLineDash([12, 8]);
    c.beginPath();
    c.ellipse(rx, ry, rw * 0.72, rh * 0.68, 0, 0, Math.PI * 2);
    c.stroke();
    c.restore();
    return;
  }

  const rug: Pt[] = [
    [rx - rw * 0.84, ry - rh],
    [rx + rw * 0.84, ry - rh],
    [rx + rw, ry + rh],
    [rx - rw, ry + rh],
  ];

  if (style === "layered") {
    cut(c, rug, "#9c4b36", 160, 2);
    const inner: Pt[] = [
      [rx - rw * 0.76, ry - rh * 0.82],
      [rx + rw * 0.76, ry - rh * 0.82],
      [rx + rw * 0.89, ry + rh * 0.8],
      [rx - rw * 0.89, ry + rh * 0.8],
    ];
    cut(c, inner, RUST, 162, 1.4);
    hatch(c, inner, { gap: 7, angle: 0.18, alpha: 0.22, seed: 163, dash: [8, 22] });
    c.strokeStyle = rgba(PAPER, 0.5);
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(rx - rw * 0.75, ry - rh * 0.64);
    c.lineTo(rx + rw * 0.75, ry - rh * 0.64);
    c.moveTo(rx - rw * 0.85, ry + rh * 0.6);
    c.lineTo(rx + rw * 0.85, ry + rh * 0.6);
    c.stroke();
    return;
  }

  // Default: Fringed patterned rust rug
  cut(c, rug, RUST, 160, 2);
  hatch(c, rug, { gap: 6, angle: 0.2, alpha: 0.28, seed: 161, dash: [8, 24] });
  c.save();
  c.strokeStyle = PAPER;
  c.globalAlpha = 0.56;
  c.lineWidth = 1.6;
  for (const side of [-1, 1]) {
    c.beginPath();
    for (let k = 0, n = 26; k <= n; k++) {
      const x = lerp(rx - rw * 0.8, rx + rw * 0.8, k / n);
      const y = ry + side * rh * 0.72 + (k % 2 ? rh * 0.11 : 0);
      if (k) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
    c.stroke();
  }
  // Woven paper fringe along left and right edges
  c.globalAlpha = 0.78;
  c.lineWidth = 1.7;
  const fringe = clamp(rw * 0.04, 6, 14);
  for (let k = 0; k < 12; k++) {
    const f = k / 11;
    const ly = lerp(ry - rh + 4, ry + rh - 4, f);
    const lx = lerp(rx - rw * 0.84, rx - rw, f);
    const rx2 = lerp(rx + rw * 0.84, rx + rw, f);
    c.beginPath();
    c.moveTo(lx, ly);
    c.lineTo(lx - fringe, ly);
    c.moveTo(rx2, ly);
    c.lineTo(rx2 + fringe, ly);
    c.stroke();
  }
  c.restore();
}

// ---- Wall elements (Shelf + Books, Framed Prints, Clock & Coat Pegs, Bookcase, Tapestry) ----

function drawWallShelf(c: Ctx, x: number, y: number, w: number, sc: number) {
  const th = 12 * sc;
  // Iron brackets
  for (const bx of [x + w * 0.11, x + w * 0.89]) {
    c.strokeStyle = BLACK;
    c.lineWidth = Math.max(2, 3.2 * sc);
    c.beginPath();
    c.moveTo(bx, y + th);
    c.lineTo(bx, y + th + 22 * sc);
    c.moveTo(bx, y + th + 13 * sc);
    c.lineTo(bx + (bx < x + w / 2 ? 15 * sc : -15 * sc), y + th);
    c.stroke();
  }
  cut(c, box(x, y, x + w, y + th), "#5a3324", 410, 1.7);
  hatch(c, box(x, y, x + w, y + th), { gap: 3, color: "#c98a3e", alpha: 0.35, seed: 411 });

  // Upright books
  const books: [number, number, number, string][] = [
    [0.06, 0.07, 54, RUST],
    [0.14, 0.06, 46, OCHRE],
    [0.21, 0.078, 58, "#3a457a"],
    [0.30, 0.056, 42, PAPER],
    [0.37, 0.066, 50, "#7a3620"],
  ];
  for (const [fx, fw, bh, col] of books) {
    const bx = x + w * fx;
    const bw = w * fw;
    const h = bh * sc;
    cut(c, box(bx, y - h, bx + bw, y), col, 415 + Math.round(bx), 1.4);
    c.fillStyle = rgba(PAPER, 0.45);
    c.fillRect(bx + 2, y - h + 8 * sc, Math.max(2, bw - 4), Math.max(1.5, 2.5 * sc));
  }
  // Leaning book
  cut(
    c,
    [
      [x + w * 0.46, y],
      [x + w * 0.525, y],
      [x + w * 0.595, y - 46 * sc],
      [x + w * 0.535, y - 50 * sc],
    ],
    "#c98a3e",
    425,
    1.4,
  );
  // Stoneware bud vase + evergreen sprig
  const vx = x + w * 0.83;
  c.fillStyle = PAPER;
  c.strokeStyle = BLACK;
  c.lineWidth = 1.5;
  c.beginPath();
  c.ellipse(vx, y - 15 * sc, 14 * sc, 15 * sc, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  cut(c, box(vx - 6 * sc, y - 35 * sc, vx + 6 * sc, y - 24 * sc), PAPER, 430, 1.4);
  c.strokeStyle = "#3a6b52";
  c.lineWidth = Math.max(1.5, 2.3 * sc);
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(vx, y - 35 * sc);
  c.quadraticCurveTo(vx - 13 * sc, y - 60 * sc, vx - 22 * sc, y - 68 * sc);
  c.moveTo(vx, y - 35 * sc);
  c.quadraticCurveTo(vx + 7 * sc, y - 58 * sc, vx + 16 * sc, y - 73 * sc);
  c.stroke();
  c.fillStyle = "#4c8466";
  for (const [dx, dy, a] of [[-13, -53, -0.8], [-18, -62, -0.5], [7, -55, 0.7], [13, -65, 0.5]]) {
    c.beginPath();
    c.ellipse(vx + dx * sc, y + dy * sc, 6.5 * sc, 2.8 * sc, a, 0, Math.PI * 2);
    c.fill();
  }
}

function drawFramedPrint(c: Ctx, x: number, y: number, w: number, h: number, kind: "mountain" | "stars") {
  const pad = Math.max(4, Math.min(w, h) * 0.06);
  cut(c, box(x, y, x + w, y + h), "#5a3324", 440, 1.8);
  cut(c, box(x + pad, y + pad, x + w - pad, y + h - pad), PAPER, 441, 1.1);
  if (kind === "mountain") {
    const m = pad + 3;
    cut(
      c,
      [
        [x + m, y + h - m],
        [x + w * 0.38, y + h * 0.34],
        [x + w * 0.62, y + h * 0.58],
        [x + w * 0.78, y + h * 0.42],
        [x + w - m, y + h - m],
      ],
      INK2,
      442,
    );
    c.fillStyle = RUST;
    c.beginPath();
    c.arc(x + w * 0.72, y + h * 0.28, Math.min(w, h) * 0.1, 0, Math.PI * 2);
    c.fill();
  } else {
    const m = pad + 3;
    cut(c, box(x + m, y + m, x + w - m, y + h - m), INK, 443);
    const pts: [number, number][] = [
      [0.25, 0.35],
      [0.42, 0.28],
      [0.58, 0.44],
      [0.76, 0.32],
      [0.68, 0.64],
      [0.44, 0.68],
    ];
    c.strokeStyle = rgba(OCHRE, 0.55);
    c.lineWidth = 1.2;
    c.beginPath();
    pts.forEach(([px, py], i) => (i ? c.lineTo(x + w * px, y + h * py) : c.moveTo(x + w * px, y + h * py)));
    c.stroke();
    c.fillStyle = PAPER;
    for (const [px, py] of pts) {
      c.beginPath();
      c.arc(x + w * px, y + h * py, Math.max(1.5, Math.min(w, h) * 0.017), 0, Math.PI * 2);
      c.fill();
    }
  }
}

export function drawLeftWall(c: Ctx, L: Geometry, style: LeftWallStyle) {
  if (style === "empty") return;
  const { W, H, tall, win, stove, s } = L;

  if (tall) {
    // Compact wall zone between window bottom and stove/logs in portrait
    const leftX = stove[0] + s * 0.38;
    const rightX = Math.min(L.table[0] - L.ts * 0.7, W * 0.58);
    const availW = rightX - leftX;
    const topY = win[3] + L.frameW * 1.8 + 8;
    const botY = L.floorY - s * 0.85;
    if (availW < 70 || botY - topY < 50) return;
    if (style === "constellation") {
      const pw = Math.min(availW * 0.75, 86);
      const ph = Math.min(botY - topY, pw * 1.12);
      drawFramedPrint(c, leftX + (availW - pw) / 2, topY + (botY - topY - ph) / 2, pw, ph, "stars");
    } else {
      const sw = Math.min(availW * 0.92, 130);
      // high on the wall, clear of the stove's top plate, so it reads as hung rather than
      // resting on the log basket
      drawWallShelf(c, leftX + (availW - sw) / 2, topY + (botY - topY) * 0.38, sw, sw / 240);
    }
    return;
  }

  // Landscape: generous wall span between stove pipe and left edge of window (clearing curtains)
  const zoneLeft = stove[0] + s * 0.34;
  const zoneRight = win[0] - L.frameW * 4.5;
  const zoneW = zoneRight - zoneLeft;
  if (zoneW < 120) return;
  const cx = (zoneLeft + zoneRight) / 2;
  const sc = clamp(zoneW / 320, 0.65, 1.08);

  if (style === "shelf-print") {
    const sw = Math.min(zoneW * 0.82, 260 * sc);
    drawWallShelf(c, cx - sw / 2, H * 0.255, sw, sc);
    const pw = 138 * sc;
    const ph = 112 * sc;
    drawFramedPrint(c, cx - pw / 2, H * 0.375, pw, ph, "mountain");
  } else if (style === "constellation") {
    const pw = 152 * sc;
    const ph = 180 * sc;
    drawFramedPrint(c, cx - pw / 2, H * 0.245, pw, ph, "stars");
  } else if (style === "print-shelf") {
    const pw = 172 * sc;
    const ph = 110 * sc;
    drawFramedPrint(c, cx - pw / 2, H * 0.15, pw, ph, "mountain");
    const sw = Math.min(zoneW * 0.76, 232 * sc);
    drawWallShelf(c, cx - sw / 2, H * 0.395, sw, sc);
  }
}

export function drawRightWall(c: Ctx, L: Geometry, style: RightWallStyle, hasGarland: boolean) {
  if (style === "empty" || L.tall) return;
  const { W, H, floorY, win } = L;
  const marginRight = hasGarland ? clamp(W * 0.032, 18, 48) : 14;
  const zoneLeft = win[2] + L.frameW * 4.2;
  const zoneRight = W - marginRight;
  const zoneW = zoneRight - zoneLeft;
  if (zoneW < 92) return;
  const cx = (zoneLeft + zoneRight) / 2;
  const sc = clamp(zoneW / 180, 0.62, 1.05);

  if (style === "pegs-clock") {
    // Round wooden wall clock
    const r = 30 * sc;
    const cy = H * 0.22;
    c.fillStyle = "#5a3324";
    c.strokeStyle = BLACK;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = PAPER;
    c.beginPath();
    c.arc(cx, cy, r * 0.76, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.strokeStyle = BLACK;
    c.lineWidth = 1.9;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(cx, cy - r * 0.48);
    c.moveTo(cx, cy);
    c.lineTo(cx + r * 0.38, cy + r * 0.12);
    c.stroke();

    // Wooden peg rail + hanging wool scarf + canvas satchel
    const py = H * 0.325;
    const rw = Math.min(zoneW * 0.84, 102 * sc);
    cut(c, box(cx - rw / 2, py, cx + rw / 2, py + 15 * sc), "#5a3324", 460, 1.6);
    for (const fx of [-0.32, 0, 0.32]) {
      c.fillStyle = OCHRE;
      c.strokeStyle = BLACK;
      c.lineWidth = 1.3;
      c.beginPath();
      c.arc(cx + rw * fx, py + 7.5 * sc, 4.2 * sc, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
    // Hanging rust wool scarf
    const sx = cx - rw * 0.32;
    c.fillStyle = RUST;
    c.strokeStyle = BLACK;
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(sx - 4 * sc, py + 11 * sc);
    c.quadraticCurveTo(sx - 11 * sc, py + 92 * sc, sx + 2 * sc, py + 152 * sc);
    c.lineTo(sx + 20 * sc, py + 152 * sc);
    c.quadraticCurveTo(sx + 12 * sc, py + 84 * sc, sx + 8 * sc, py + 11 * sc);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = PAPER;
    c.fillRect(sx + 0.5 * sc, py + 128 * sc, 18.5 * sc, 6.5 * sc);
    c.fillRect(sx - 0.5 * sc, py + 113 * sc, 18.5 * sc, 4.5 * sc);

    // Hanging ochre canvas satchel
    const bx = cx + rw * 0.32;
    cut(c, box(bx - 19 * sc, py + 62 * sc, bx + 22 * sc, py + 116 * sc), "#c98a3e", 465, 1.7);
    c.strokeStyle = "#3a2219";
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(bx - 8 * sc, py + 62 * sc);
    c.lineTo(bx, py + 10 * sc);
    c.lineTo(bx + 12 * sc, py + 62 * sc);
    c.stroke();
  } else if (style === "bookcase") {
    const bw = Math.min(zoneW * 0.86, 148 * sc);
    const bx = cx - bw / 2;
    const by = H * 0.205;
    cut(c, box(bx, by, bx + bw, floorY + 3), "#4a2a1e", 610, 2);
    cut(c, box(bx + 9 * sc, by + 11 * sc, bx + bw - 9 * sc, floorY - 10), "#261712", 611, 1.3);
    const cols = [RUST, OCHRE, PAPER, INK2, "#7a3620", "#c98a3e"];
    const shelfGap = (floorY - by - 28 * sc) / 4;
    for (let row = 0; row < 4; row++) {
      const sy = by + shelfGap * (row + 0.92);
      cut(c, box(bx + 7 * sc, sy, bx + bw - 7 * sc, sy + 9 * sc), "#5a3324", 612 + row, 1.3);
      let xCur = bx + 14 * sc;
      for (let b = 0; b < 6 && xCur < bx + bw - 22 * sc; b++) {
        const w = (13 + ((row * 7 + b * 5) % 8)) * sc;
        const h = Math.min(shelfGap * 0.72, (42 + ((row * 3 + b * 11) % 22)) * sc);
        if (xCur + w > bx + bw - 13 * sc) break;
        cut(c, box(xCur, sy - h, xCur + w, sy), cols[(row + b) % cols.length], 620 + row * 10 + b, 1.2);
        xCur += w + 2.5 * sc;
      }
    }
  } else if (style === "tapestry") {
    const tw = Math.min(zoneW * 0.76, 124 * sc);
    const th = tw * 1.52;
    const tx = cx - tw / 2;
    const ty = H * 0.235;
    cut(c, box(tx - 9 * sc, ty - 7 * sc, tx + tw + 9 * sc, ty), "#5a3324", 700, 1.5);
    cut(c, box(tx, ty, tx + tw, ty + th), PAPER, 701, 2);
    cut(c, box(tx + tw * 0.1, ty + th * 0.12, tx + tw * 0.9, ty + th * 0.31), INK2, 702);
    cut(
      c,
      [
        [tx + tw * 0.5, ty + th * 0.42],
        [tx + tw * 0.84, ty + th * 0.62],
        [tx + tw * 0.5, ty + th * 0.82],
        [tx + tw * 0.16, ty + th * 0.62],
      ],
      RUST,
      703,
      1.4,
    );
    c.fillStyle = OCHRE;
    c.beginPath();
    c.arc(tx + tw * 0.5, ty + th * 0.62, tw * 0.13, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = PAPER;
    c.lineWidth = Math.max(1.5, 2 * sc);
    for (let k = 0; k < 10; k++) {
      const fx = lerp(tx + tw * 0.08, tx + tw * 0.92, k / 9);
      c.beginPath();
      c.moveTo(fx, ty + th);
      c.lineTo(fx, ty + th + 18 * sc);
      c.stroke();
    }
  }
}

// ---- Window curtains & sill items ----

export function drawCurtains(c: Ctx, L: Geometry, style: CurtainStyle) {
  if (style === "off") return;
  const [x0, y0, x1, y1] = L.win;
  const fw = L.frameW;
  const pad = L.tall ? fw * 1.8 : fw * 3.1;
  const inReach = L.tall ? fw * 0.55 : fw * 1.25;
  const rodY = y0 - fw * (L.tall ? 1.6 : 2.0);
  const color = style === "sheer" ? PAPER : "#dfd2b7";
  const striped = style === "linen";

  // Iron curtain rod + ochre finials
  cut(c, box(x0 - pad - 6, rodY - 3, x1 + pad + 6, rodY + 3), DEEP, 450, 1.4);
  for (const fx of [x0 - pad - 8, x1 + pad + 8]) {
    c.fillStyle = OCHRE;
    c.strokeStyle = BLACK;
    c.lineWidth = 1.3;
    c.beginPath();
    c.arc(fx, rodY, Math.max(3.5, fw * 0.42), 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }

  for (const side of [-1, 1]) {
    const outer = side < 0 ? x0 - pad : x1 + pad;
    const inner = side < 0 ? x0 + inReach : x1 - inReach;
    const pinch = side < 0 ? x0 - pad * 0.55 : x1 + pad * 0.55;
    const topY = rodY + 3;
    const tieY = y0 + (y1 - y0) * 0.62;
    const botY = y1 + fw * (L.tall ? 2.4 : 3.4);

    c.save();
    c.beginPath();
    c.moveTo(outer, topY);
    c.lineTo(inner, topY);
    c.quadraticCurveTo(inner - side * fw * 0.8, tieY - (y1 - y0) * 0.09, pinch, tieY);
    c.quadraticCurveTo(inner - side * fw * 1.1, tieY + (y1 - y0) * 0.14, inner - side * fw * 0.5, botY);
    c.lineTo(outer, botY);
    c.closePath();
    c.fillStyle = color;
    c.fill();
    c.strokeStyle = BLACK;
    c.lineWidth = 1.8;
    c.lineJoin = "round";
    c.stroke();
    c.clip();

    c.strokeStyle = rgba(INK2, striped ? 0.34 : 0.18);
    c.lineWidth = striped ? 2.5 : 1.6;
    for (let k = 1; k <= 3; k++) {
      const fx = lerp(outer, inner, k / 4);
      c.beginPath();
      c.moveTo(fx, topY);
      c.quadraticCurveTo(lerp(outer, pinch, k / 4), tieY, fx, botY);
      c.stroke();
    }
    c.restore();

    // Ochre tie-back cord
    c.strokeStyle = OCHRE;
    c.lineWidth = Math.max(2.5, fw * 0.28);
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(outer, tieY);
    c.lineTo(pinch, tieY);
    c.stroke();
    c.strokeStyle = BLACK;
    c.lineWidth = 1;
    c.stroke();
  }
}

export function drawSillItem(c: Ctx, L: Geometry, style: SillStyle) {
  if (style === "empty") return;
  const [x0, , x1, y1] = L.win;
  const ww = x1 - x0;
  const px = x0 + ww * 0.16;
  const py = y1 + L.frameW * 0.15;
  const sc = clamp(ww / 460, 0.55, 1.08);

  if (style === "plant") {
    cut(c, [[px - 13 * sc, py], [px + 13 * sc, py], [px + 17 * sc, py - 22 * sc], [px - 17 * sc, py - 22 * sc]], RUST, 470, 1.5);
    c.fillStyle = "#3f7259";
    c.strokeStyle = BLACK;
    c.lineWidth = 1.3;
    for (const [dx, dy, r] of [[-11, -31, 10], [0, -39, 12], [11, -31, 10], [0, -28, 10]]) {
      c.beginPath();
      c.arc(px + dx * sc, py + dy * sc, r * sc, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
  } else if (style === "candle") {
    cut(c, box(px - 9 * sc, py - 32 * sc, px + 9 * sc, py), PAPER, 640, 1.4);
    c.fillStyle = OCHRE;
    c.strokeStyle = BLACK;
    c.lineWidth = 1.1;
    c.beginPath();
    c.ellipse(px, py - 40 * sc, 4.2 * sc, 8.5 * sc, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }
}

// ---- Desk (Classic vs Drawer + cozy study props) ----

export function drawDesk(c: Ctx, L: Geometry, style: DeskStyle) {
  const [tx, ty] = L.table;
  const ts = L.ts;
  // Legs
  for (const lx of [-1.04, 0.96]) {
    cut(c, box(tx + ts * lx, ty - ts * 0.68, tx + ts * (lx + 0.08), ty + 2), "#4a2a1e", 192, 1.5);
  }
  // Apron or dual drawers
  if (style === "drawer") {
    cut(c, box(tx - ts * 0.96, ty - ts * 0.68, tx + ts * 0.96, ty - ts * 0.45), "#4a2a1e", 193, 1.5);
    cut(c, box(tx - ts * 0.84, ty - ts * 0.64, tx - ts * 0.06, ty - ts * 0.49), "#5a3324", 194, 1.2);
    cut(c, box(tx + ts * 0.06, ty - ts * 0.64, tx + ts * 0.84, ty - ts * 0.49), "#5a3324", 195, 1.2);
    c.fillStyle = OCHRE;
    c.strokeStyle = BLACK;
    c.lineWidth = 1.1;
    const kr = Math.max(2.2, ts * 0.025);
    for (const kx of [-0.45, 0.45]) {
      c.beginPath();
      c.arc(tx + ts * kx, ty - ts * 0.565, kr, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
  } else {
    cut(c, box(tx - ts * 0.96, ty - ts * 0.68, tx + ts * 0.96, ty - ts * 0.56), "#4a2a1e", 193, 1.4);
  }
  // Tabletop
  const top = box(tx - ts * 1.12, ty - ts * 0.8, tx + ts * 1.12, ty - ts * 0.68);
  cut(c, top, "#5a3324", 190, 1.8);
  hatch(c, top, { gap: 3, alpha: 0.3, color: "#c98a3e", seed: 191 });

  // Stacked study books on left end of desk
  cut(c, box(tx - ts * 1.0, ty - ts * 0.88, tx - ts * 0.6, ty - ts * 0.8), "#2c3463", 250, 1.3);
  cut(c, box(tx - ts * 0.96, ty - ts * 0.95, tx - ts * 0.64, ty - ts * 0.88), RUST, 251, 1.3);
  cut(c, box(tx - ts * 0.91, ty - ts * 1.01, tx - ts * 0.68, ty - ts * 0.95), OCHRE, 252, 1.2);

  // Open notebook & ceramic mug
  cut(c, [[tx - ts * 0.52, ty - ts * 0.8], [tx - ts * 0.05, ty - ts * 0.86], [tx - ts * 0.02, ty - ts * 0.8]], PAPER, 193, 1.1);
  cut(c, [[tx - ts * 0.02, ty - ts * 0.8], [tx + ts * 0.05, ty - ts * 0.86], [tx + ts * 0.42, ty - ts * 0.8]], "#e4d8bf", 194, 1.1);
  cut(c, box(tx + ts * 0.18, ty - ts * 0.98, tx + ts * 0.33, ty - ts * 0.8), RUST, 197, 1.3);
  c.strokeStyle = BLACK;
  c.lineWidth = Math.max(1.4, ts * 0.013);
  c.beginPath();
  c.arc(tx + ts * 0.33, ty - ts * 0.89, ts * 0.045, -Math.PI / 2, Math.PI / 2);
  c.stroke();

  // Lantern frame & handle (glass lit dynamically in frame layer)
  const [g0, g1, g2, g3] = L.lanternGlass;
  const cx = (g0 + g2) / 2;
  cut(c, box(g0 - ts * 0.05, g3, g2 + ts * 0.05, g3 + ts * 0.06), DEEP, 195, 1.4);
  cut(c, [[g0 - ts * 0.05, g1], [g2 + ts * 0.05, g1], [cx, g1 - ts * 0.12]], DEEP, 196, 1.4);
  c.strokeStyle = DEEP;
  c.lineWidth = Math.max(1.5, ts * 0.02);
  c.beginPath();
  c.arc(cx, g1 - ts * 0.12, ts * 0.07, Math.PI, 0);
  c.stroke();
}

// ---- Chairs (Wingback, Club + Pouf, Nordic) ----

function drawWingbackChair(c: Ctx) {
  c.fillStyle = rgba(BLACK, 0.38);
  c.beginPath();
  c.ellipse(0, 8, 128, 22, 0, 0, Math.PI * 2);
  c.fill();

  for (const [lx, h] of [[-86, 36], [78, 36], [-62, 26], [56, 26]]) {
    cut(c, [[lx - 7, -h], [lx + 7, -h], [lx + 4, 6], [lx - 4, 6]], "#3a2219", 500 + lx, 1.8);
  }

  // Soft rounded tall curved wingback
  c.fillStyle = "#8f3d2c";
  c.strokeStyle = BLACK;
  c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(-92, -32);
  c.bezierCurveTo(-112, -108, -104, -192, -52, -214);
  c.bezierCurveTo(-10, -228, 54, -222, 86, -196);
  c.bezierCurveTo(110, -174, 114, -102, 94, -32);
  c.closePath();
  c.fill();
  c.stroke();

  // Inner curved recess
  c.fillStyle = "#6e2c20";
  c.strokeStyle = BLACK;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-84, -46);
  c.bezierCurveTo(-96, -110, -86, -176, -42, -194);
  c.bezierCurveTo(-10, -206, 34, -200, 56, -182);
  c.bezierCurveTo(68, -140, 62, -92, 54, -52);
  c.closePath();
  c.fill();
  c.stroke();

  // Soft upholstered channels & button dimples
  c.strokeStyle = rgba(BLACK, 0.38);
  c.lineWidth = 1.6;
  for (const cx of [-44, -12, 20]) {
    c.beginPath();
    c.moveTo(cx, -190);
    c.quadraticCurveTo(cx - 4, -135, cx + 2, -88);
    c.stroke();
  }
  c.fillStyle = "#4d1d15";
  for (const [bx, by] of [[-46, -142], [-14, -146], [18, -142]]) {
    c.beginPath();
    c.arc(bx, by, 3.2, 0, Math.PI * 2);
    c.fill();
  }

  // Plump cream & ochre striped lumbar pillow
  c.save();
  c.translate(-14, -92);
  c.rotate(-0.08);
  c.fillStyle = PAPER;
  c.strokeStyle = BLACK;
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(-48, -32, 96, 62, 22);
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = OCHRE;
  for (let i = -36; i <= 36; i += 24) c.fillRect(i, -34, 8, 68);
  c.restore();
  c.stroke();
  c.restore();

  // Plush seat cushion
  c.fillStyle = "#a34a35";
  c.strokeStyle = BLACK;
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(-90, -52);
  c.quadraticCurveTo(-84, -76, -10, -78);
  c.quadraticCurveTo(68, -76, 86, -50);
  c.quadraticCurveTo(92, -26, 76, -22);
  c.lineTo(-82, -22);
  c.quadraticCurveTo(-96, -26, -90, -52);
  c.closePath();
  c.fill();
  c.stroke();
  c.strokeStyle = rgba(PAPER, 0.3);
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(-80, -48);
  c.quadraticCurveTo(0, -54, 76, -46);
  c.stroke();

  // Rolled plush arms
  c.fillStyle = "#8f3d2c";
  c.strokeStyle = BLACK;
  c.lineWidth = 2.2;
  c.beginPath();
  c.ellipse(-90, -84, 24, 34, -0.15, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.fillStyle = "#7a3122";
  c.beginPath();
  c.roundRect(-110, -84, 34, 62, 12);
  c.fill();
  c.stroke();

  c.fillStyle = "#9d4633";
  c.beginPath();
  c.moveTo(56, -92);
  c.bezierCurveTo(64, -122, 114, -120, 114, -84);
  c.lineTo(106, -24);
  c.quadraticCurveTo(80, -18, 56, -26);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = "#7a3122";
  c.beginPath();
  c.ellipse(84, -86, 22, 20, 0.1, 0, Math.PI * 2);
  c.fill();
  c.stroke();

  // Loosely draped fringed knit throw blanket
  c.fillStyle = "#dfd2b7";
  c.strokeStyle = BLACK;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(22, -214);
  c.quadraticCurveTo(72, -212, 96, -180);
  c.bezierCurveTo(118, -148, 124, -104, 114, -56);
  c.quadraticCurveTo(92, -48, 72, -58);
  c.bezierCurveTo(76, -104, 72, -144, 52, -172);
  c.quadraticCurveTo(36, -190, 14, -196);
  c.closePath();
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = INK2;
  for (let k = 0; k < 4; k++) c.fillRect(10, -195 + k * 34, 120, 7);
  c.fillStyle = RUST;
  for (let k = 0; k < 3; k++) c.fillRect(10, -178 + k * 34, 120, 4);
  c.restore();
  c.stroke();
  c.strokeStyle = "#dfd2b7";
  c.lineWidth = 2;
  c.lineCap = "round";
  for (let k = 0; k < 7; k++) {
    const fx = 74 + k * 6.2;
    c.beginPath();
    c.moveTo(fx, -55);
    c.lineTo(fx + 1, -43);
    c.stroke();
  }
}

function drawClubChair(c: Ctx, withPouf: boolean) {
  c.fillStyle = rgba(BLACK, 0.36);
  c.beginPath();
  c.ellipse(withPouf ? -18 : 0, 10, withPouf ? 146 : 122, 22, 0, 0, Math.PI * 2);
  c.fill();

  for (const [lx, dx] of [[-86, -6], [84, 6], [-64, -3], [62, 3]]) {
    cut(c, [[lx - 6, -34], [lx + 6, -34], [lx + dx + 4, 8], [lx + dx - 4, 8]], "#4a2a1e", 650 + lx, 1.8);
  }

  // Rounded plush indigo backrest
  c.fillStyle = "#354073";
  c.strokeStyle = BLACK;
  c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(-98, -36);
  c.bezierCurveTo(-114, -106, -104, -182, -56, -198);
  c.quadraticCurveTo(0, -210, 56, -198);
  c.bezierCurveTo(104, -182, 114, -106, 98, -36);
  c.closePath();
  c.fill();
  c.stroke();

  c.fillStyle = "#48558f";
  c.strokeStyle = BLACK;
  c.lineWidth = 1.8;
  c.beginPath();
  c.moveTo(-78, -56);
  c.bezierCurveTo(-86, -118, -74, -172, -38, -182);
  c.quadraticCurveTo(0, -190, 38, -182);
  c.bezierCurveTo(74, -172, 86, -118, 78, -56);
  c.closePath();
  c.fill();
  c.stroke();

  c.fillStyle = "#232a52";
  for (const [bx, by] of [[-32, -138], [0, -142], [32, -138]]) {
    c.beginPath();
    c.arc(bx, by, 3.2, 0, Math.PI * 2);
    c.fill();
  }

  // Ochre throw pillow
  c.save();
  c.translate(-32, -96);
  c.rotate(-0.14);
  c.fillStyle = OCHRE;
  c.strokeStyle = BLACK;
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(-34, -30, 68, 58, 16);
  c.fill();
  c.stroke();
  c.strokeStyle = rgba(PAPER, 0.65);
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-22, 0);
  c.lineTo(22, 0);
  c.moveTo(0, -18);
  c.lineTo(0, 18);
  c.stroke();
  c.restore();

  // Rust velvet seat cushion
  c.fillStyle = RUST;
  c.strokeStyle = BLACK;
  c.lineWidth = 2.2;
  c.beginPath();
  c.roundRect(-88, -68, 176, 44, 18);
  c.fill();
  c.stroke();

  // Rounded armrests
  c.fillStyle = "#3b477d";
  c.strokeStyle = BLACK;
  c.lineWidth = 2.2;
  c.beginPath();
  c.roundRect(-114, -108, 34, 80, 16);
  c.fill();
  c.stroke();
  c.beginPath();
  c.roundRect(80, -108, 34, 80, 16);
  c.fill();
  c.stroke();

  // Patchwork throw folded over right arm
  c.fillStyle = PAPER;
  c.strokeStyle = BLACK;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(58, -132);
  c.quadraticCurveTo(106, -130, 118, -94);
  c.lineTo(114, -22);
  c.quadraticCurveTo(84, -16, 66, -26);
  c.closePath();
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = RUST;
  c.fillRect(62, -112, 26, 26);
  c.fillRect(88, -86, 28, 26);
  c.fillRect(62, -60, 26, 26);
  c.fillStyle = OCHRE;
  c.fillRect(88, -112, 28, 26);
  c.fillRect(62, -86, 26, 26);
  c.fillRect(88, -60, 28, 26);
  c.restore();
  c.stroke();

  if (withPouf) {
    c.save();
    c.translate(-156, -4);
    c.fillStyle = rgba(BLACK, 0.32);
    c.beginPath();
    c.ellipse(0, 14, 48, 12, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#c98a3e";
    c.strokeStyle = BLACK;
    c.lineWidth = 2.2;
    c.beginPath();
    c.ellipse(0, -12, 44, 27, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.strokeStyle = rgba(PAPER, 0.5);
    c.lineWidth = 2;
    for (const a of [-0.6, -0.2, 0.2, 0.6]) {
      c.beginPath();
      c.moveTo(Math.sin(a) * 30, -36);
      c.quadraticCurveTo(Math.sin(a) * 50, -12, Math.sin(a) * 30, 10);
      c.stroke();
    }
    c.restore();
  }
}

function drawNordicChair(c: Ctx) {
  c.fillStyle = rgba(BLACK, 0.34);
  c.beginPath();
  c.ellipse(0, 8, 120, 20, 0, 0, Math.PI * 2);
  c.fill();

  c.strokeStyle = BLACK;
  c.lineWidth = 14;
  c.lineCap = "round";
  c.lineJoin = "round";
  for (const dir of [-1, 1]) {
    c.beginPath();
    c.moveTo(dir * 96, 4);
    c.lineTo(dir * 82, -104);
    c.quadraticCurveTo(dir * 80, -124, dir * 56, -124);
    c.stroke();
  }
  c.strokeStyle = "#c98a3e";
  c.lineWidth = 9.5;
  for (const dir of [-1, 1]) {
    c.beginPath();
    c.moveTo(dir * 96, 4);
    c.lineTo(dir * 82, -104);
    c.quadraticCurveTo(dir * 80, -124, dir * 56, -124);
    c.stroke();
  }

  c.fillStyle = "#8a5228";
  c.strokeStyle = BLACK;
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(-78, -206, 156, 126, 36);
  c.fill();
  c.stroke();

  c.fillStyle = PAPER;
  c.strokeStyle = BLACK;
  c.lineWidth = 2.2;
  c.beginPath();
  c.roundRect(-74, -196, 148, 124, 34);
  c.fill();
  c.stroke();

  c.strokeStyle = rgba(INK2, 0.2);
  c.lineWidth = 1.4;
  for (let i = -54; i <= 54; i += 18) {
    c.beginPath();
    c.moveTo(i, -182);
    c.lineTo(i, -84);
    c.stroke();
  }

  c.save();
  c.translate(-22, -110);
  c.rotate(-0.1);
  c.fillStyle = RUST;
  c.strokeStyle = BLACK;
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(-36, -28, 72, 54, 18);
  c.fill();
  c.stroke();
  c.strokeStyle = rgba(PAPER, 0.55);
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-26, -6);
  c.lineTo(26, -6);
  c.moveTo(-26, 6);
  c.lineTo(26, 6);
  c.stroke();
  c.restore();

  c.fillStyle = "#e6dac0";
  c.strokeStyle = BLACK;
  c.lineWidth = 2.2;
  c.beginPath();
  c.roundRect(-84, -84, 168, 46, 20);
  c.fill();
  c.stroke();

  for (const dir of [-1, 1]) {
    c.fillStyle = "#c98a3e";
    c.strokeStyle = BLACK;
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(dir < 0 ? -104 : 68, -118, 36, 16, 8);
    c.fill();
    c.stroke();
  }

  c.fillStyle = INK2;
  c.strokeStyle = BLACK;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(64, -124);
  c.quadraticCurveTo(96, -126, 108, -102);
  c.lineTo(104, -36);
  c.quadraticCurveTo(80, -30, 66, -40);
  c.closePath();
  c.fill();
  c.stroke();
  c.strokeStyle = OCHRE;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(68, -56);
  c.lineTo(103, -54);
  c.stroke();
}

export function drawDecorChair(c: Ctx, L: Geometry, style: ChairStyle) {
  const [cx, cy] = L.chair;
  const sc = L.cs / 185;
  c.save();
  c.translate(cx, cy);
  c.scale(sc, sc);
  if (style === "club") drawClubChair(c, !L.tall);
  else if (style === "nordic") drawNordicChair(c);
  else drawWingbackChair(c);
  c.restore();
}

export function drawCabinDecorWall(c: Ctx, L: Geometry, decor: CabinDecor) {
  drawBaseboard(c, L);
  if (decor.garland) drawGarlandAndBeams(c, L);
  drawLeftWall(c, L, decor.leftWall);
  drawRightWall(c, L, decor.rightWall, decor.garland);
}

export function drawCabinDecorWindow(c: Ctx, L: Geometry, decor: CabinDecor) {
  drawCurtains(c, L, decor.curtains);
  drawSillItem(c, L, decor.sill);
}
