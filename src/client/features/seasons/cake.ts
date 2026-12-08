/*
 * The birthday cake that stands in the home page hero (where the Christmas tree goes in December): two tiers
 * of buttercream, dusty pink and cream, with icing dripping over the edges, piped rosettes and shell borders,
 * strawberries on the ledge and five candles. It's meant to look like a real cake, not a toy: soft shadows
 * under the icing and where the tiers sit, palette-knife marks and a fine grain on the cream, muted colours.
 * The cake is painted once; the flames are drawn live so they can flicker.
 */
import { newLive, type DecorItem } from "./layer.ts";
import { easeOut, glowSprite, heroBounds, heroSpot, mix, offscreen, seeded } from "./util.ts";

/** The drawing is laid out on a 220 × 226 grid, scaled to the real size. */
const GRID_W = 220;
const GRID_H = 226;
const CX = 110;

const ROSE = [226, 160, 168];
const CREAM = [246, 234, 214];
const ICING_ROSE = [236, 178, 186];
const ICING_WHITE = [252, 246, 236];
/** Shadow tone: a warm brown rather than grey, as under real cream. */
const SHADE = [96, 52, 44];
const CANDLE_COLORS = [[150, 186, 222], [230, 150, 160], [160, 200, 160], [236, 200, 130], [190, 168, 220]];

type Flame = { x: number; y: number; phase: number };
type CakeArt = { image: HTMLCanvasElement; flames: Flame[]; unit: number };
type Rand = () => number;

const rgba = (c: number[], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/** Canvas shadows are measured in device pixels and ignore the scale, so they're given in grid units × px. */
const shadow = (ctx: CanvasRenderingContext2D, px: number, blur: number, y: number, alpha: number, x = 0) => {
  ctx.shadowColor = rgba(SHADE, alpha);
  ctx.shadowBlur = blur * px;
  ctx.shadowOffsetX = x * px;
  ctx.shadowOffsetY = y * px;
};

/** A soft, warm contact shadow: an ellipse blurred out. */
const softShadow = (ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, alpha: number) => {
  const fade = ctx.createRadialGradient(x, y, 0, x, y, rx);
  fade.addColorStop(0, rgba(SHADE, alpha));
  fade.addColorStop(0.7, rgba(SHADE, alpha * 0.45));
  fade.addColorStop(1, rgba(SHADE, 0));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  ctx.translate(-x, -y);
  ctx.fillStyle = fade;
  ctx.beginPath();
  ctx.arc(x, y, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

/** The side wall of a tier, shaded like a cylinder, with the faint vertical marks a palette knife leaves. */
const tierSide = (ctx: CanvasRenderingContext2D, rx: number, top: number, bottom: number, ry: number, body: number[], rand: Rand) => {
  const wall = new Path2D();
  wall.moveTo(CX - rx, top);
  wall.lineTo(CX - rx, bottom);
  wall.ellipse(CX, bottom, rx, ry, 0, Math.PI, 0, true);
  wall.lineTo(CX + rx, top);
  wall.closePath();

  const side = ctx.createLinearGradient(CX - rx, 0, CX + rx, 0);
  side.addColorStop(0, mix(body, SHADE, 0.38));
  side.addColorStop(0.12, mix(body, SHADE, 0.14));
  side.addColorStop(0.36, mix(body, [255, 250, 240], 0.22));
  side.addColorStop(0.55, mix(body, [255, 250, 240], 0.08));
  side.addColorStop(0.85, mix(body, SHADE, 0.16));
  side.addColorStop(1, mix(body, SHADE, 0.42));
  ctx.fillStyle = side;
  ctx.fill(wall);

  ctx.save();
  ctx.clip(wall);
  // Knife marks: short, faint sweeps round the side at different heights, as left when smoothing cream.
  for (let i = 0; i < 26; i++) {
    const y = top + rand() * (bottom - top + ry);
    const from = Math.PI * (0.1 + rand() * 0.6);
    const to = from + 0.3 + rand() * 0.6;
    ctx.strokeStyle = rand() < 0.6 ? `rgba(255,252,245,${0.06 + rand() * 0.08})` : rgba(SHADE, 0.03 + rand() * 0.04);
    ctx.lineWidth = 0.8 + rand() * 1.6;
    ctx.beginPath();
    ctx.ellipse(CX, y, rx, ry, 0, from, Math.min(to, Math.PI * 0.95));
    ctx.stroke();
  }
  // Darker towards the foot, where less light reaches.
  const foot = ctx.createLinearGradient(0, top, 0, bottom + ry);
  foot.addColorStop(0, rgba(SHADE, 0));
  foot.addColorStop(0.7, rgba(SHADE, 0.04));
  foot.addColorStop(1, rgba(SHADE, 0.16));
  ctx.fillStyle = foot;
  ctx.fill(wall);
  ctx.restore();
};

/** Icing over the top of a tier that runs down the front in drips with heavy rounded ends, casting a soft shadow. */
const tierIcing = (ctx: CanvasRenderingContext2D, rx: number, top: number, bottom: number, ry: number, icing: number[], rand: Rand, px: number) => {
  const count = Math.round(rx / 9);
  const drips = Array.from({ length: count }, (_, i) => ({
    at: (i + 0.2 + rand() * 0.6) / count,
    length: 3 + rand() ** 1.4 * (bottom - top) * 0.5,
    width: 0.018 + rand() * 0.02,
  }));
  // Each drip is a narrow run ending in a rounded bead.
  const depth = (t: number) => {
    let d = 3.2 + Math.sin(t * 37) * 0.6;
    for (const drip of drips) {
      const x = (t - drip.at) / drip.width;
      if (Math.abs(x) < 1) d = Math.max(d, 3 + drip.length * (1 - x * x) ** 0.3);
    }
    return d;
  };
  const shape = new Path2D();
  shape.ellipse(CX, top, rx + 1.2, ry, 0, Math.PI, 0, false);
  const steps = 160;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * Math.PI;
    // Drips foreshorten towards the sides, where the wall turns away.
    const facing = Math.sin(angle);
    shape.lineTo(CX + Math.cos(angle) * (rx + 1.2), top + facing * ry + depth(1 - t) * (0.35 + 0.65 * facing));
  }
  shape.closePath();

  ctx.save();
  shadow(ctx, px, 2.6, 1.2, 0.32);
  const fill = ctx.createLinearGradient(CX - rx, 0, CX + rx, 0);
  fill.addColorStop(0, mix(icing, SHADE, 0.2));
  fill.addColorStop(0.35, mix(icing, [255, 255, 255], 0.25));
  fill.addColorStop(0.7, mix(icing, [255, 255, 255], 0.05));
  fill.addColorStop(1, mix(icing, SHADE, 0.24));
  ctx.fillStyle = fill;
  ctx.fill(shape);
  ctx.restore();

  // The top: flat and a touch lighter, with a soft sheen nearer the light.
  const surface = ctx.createRadialGradient(CX - rx * 0.3, top - ry * 0.3, 1, CX, top, rx);
  surface.addColorStop(0, mix(icing, [255, 255, 255], 0.5));
  surface.addColorStop(1, mix(icing, [255, 255, 255], 0.12));
  ctx.fillStyle = surface;
  ctx.beginPath();
  ctx.ellipse(CX, top, rx * 0.97, ry * 0.86, 0, 0, Math.PI * 2);
  ctx.fill();
};

/** A piped swirl of cream: a rounded mound with a spiral groove, lit from the upper left. */
const rosette = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, cream: number[], px: number) => {
  ctx.save();
  shadow(ctx, px, 2, 0.8, 0.3);
  const mound = ctx.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.1, x, y, r * 1.05);
  mound.addColorStop(0, mix(cream, [255, 255, 255], 0.6));
  mound.addColorStop(0.6, rgba(cream, 1));
  mound.addColorStop(1, mix(cream, SHADE, 0.25));
  ctx.fillStyle = mound;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = rgba(SHADE, 0.1);
  ctx.lineWidth = r * 0.22;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let a = 0; a < Math.PI * 2.2; a += 0.2) {
    const k = 1 - a / (Math.PI * 3);
    const sx = x + Math.cos(a) * r * 0.78 * k;
    const sy = y + Math.sin(a) * r * 0.64 * k;
    if (a === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,.55)";
  ctx.beginPath();
  ctx.ellipse(x - r * 0.32, y - r * 0.38, r * 0.22, r * 0.12, -0.5, 0, Math.PI * 2);
  ctx.fill();
};

/** A shell border round the foot of a tier: a row of small piped beads, each overlapping the last. */
const shellBorder = (ctx: CanvasRenderingContext2D, rx: number, y: number, ry: number, cream: number[], px: number) => {
  const count = Math.round(rx / 4.2);
  for (let i = 0; i <= count; i++) {
    const angle = Math.PI - (i / count) * Math.PI;
    const sx = CX + Math.cos(angle) * rx;
    const sy = y + Math.sin(angle) * ry;
    const size = 3.6 * (0.6 + 0.4 * Math.sin(angle));
    ctx.save();
    shadow(ctx, px, 1.6, 0.6, 0.28);
    const bead = ctx.createRadialGradient(sx - size * 0.4, sy - size * 0.5, 0.2, sx, sy, size * 1.3);
    bead.addColorStop(0, mix(cream, [255, 255, 255], 0.55));
    bead.addColorStop(1, mix(cream, SHADE, 0.2));
    ctx.fillStyle = bead;
    ctx.beginPath();
    ctx.ellipse(sx, sy, size * 1.25, size, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
};

/** A strawberry, matte with a little sheen; a `cut` one is halved, showing the pale heart. */
const strawberry = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, cut: boolean, rand: Rand, px: number) => {
  const outline = new Path2D();
  outline.moveTo(x, y + r * 1.15);
  outline.bezierCurveTo(x - r * 1.25, y + r * 0.25, x - r * 1.05, y - r * 0.95, x, y - r * 0.78);
  outline.bezierCurveTo(x + r * 1.05, y - r * 0.95, x + r * 1.25, y + r * 0.25, x, y + r * 1.15);
  ctx.save();
  shadow(ctx, px, 2.4, 1, 0.35);
  const berry = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y + r * 0.1, r * 1.2);
  berry.addColorStop(0, "#d9454e");
  berry.addColorStop(0.55, "#b8202f");
  berry.addColorStop(1, "#6e0e19");
  ctx.fillStyle = berry;
  ctx.fill(outline);
  ctx.restore();
  if (cut) {
    // The cut face: pale flesh shading to red at the rim.
    ctx.save();
    ctx.clip(outline);
    const flesh = ctx.createRadialGradient(x, y + r * 0.1, r * 0.1, x, y + r * 0.1, r * 1.05);
    flesh.addColorStop(0, "#fbe3e0");
    flesh.addColorStop(0.45, "#f19ea2");
    flesh.addColorStop(0.85, "#d8424f");
    flesh.addColorStop(1, "#a51a28");
    ctx.fillStyle = flesh;
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.12, r * 0.9, r * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // Seeds sit in little dimples.
    for (let i = 0; i < 9; i++) {
      const sx = x + (rand() - 0.5) * r * 1.3;
      const sy = y - r * 0.5 + rand() * r * 1.4;
      ctx.fillStyle = "rgba(90,10,20,.45)";
      ctx.beginPath();
      ctx.ellipse(sx, sy + 0.3, r * 0.09, r * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(240,210,140,.8)";
      ctx.beginPath();
      ctx.ellipse(sx, sy, r * 0.05, r * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,255,255,.22)";
    ctx.beginPath();
    ctx.ellipse(x - r * 0.4, y - r * 0.25, r * 0.18, r * 0.3, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hull: a few pointed leaves.
  for (const turn of [-1.1, -0.45, 0.2, 0.85]) {
    ctx.save();
    ctx.translate(x, y - r * 0.78);
    ctx.rotate(turn + (rand() - 0.5) * 0.3);
    const leaf = ctx.createLinearGradient(0, 0, 0, -r * 0.7);
    leaf.addColorStop(0, "#2f6b33");
    leaf.addColorStop(1, "#5f9a4c");
    ctx.fillStyle = leaf;
    ctx.beginPath();
    ctx.moveTo(-r * 0.13, 0);
    ctx.quadraticCurveTo(-r * 0.16, -r * 0.4, 0, -r * 0.68);
    ctx.quadraticCurveTo(r * 0.16, -r * 0.4, r * 0.13, 0);
    ctx.fill();
    ctx.restore();
  }
};

/** A thin wax candle with a soft spiral stripe and a drop of wax run down one side. Returns the wick tip. */
const candle = (ctx: CanvasRenderingContext2D, x: number, base: number, color: number[], rand: Rand, px: number) => {
  const w = 4.4;
  const h = 24;
  const body = new Path2D();
  body.roundRect(x - w / 2, base - h, w, h, [1.6, 1.6, 0.4, 0.4]);
  ctx.save();
  shadow(ctx, px, 1.5, 0, 0.25, 0.8);
  const wax = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  wax.addColorStop(0, mix(color, [255, 250, 240], 0.55));
  wax.addColorStop(0.4, mix(color, [255, 252, 245], 0.82));
  wax.addColorStop(1, mix(color, SHADE, 0.12));
  ctx.fillStyle = wax;
  ctx.fill(body);
  ctx.restore();
  ctx.save();
  ctx.clip(body);
  ctx.strokeStyle = mix(color, SHADE, 0.08);
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 1.8;
  for (let y = base + 4; y > base - h - 6; y -= 6) {
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.lineTo(x + w, y - 5);
    ctx.stroke();
  }
  ctx.restore();
  // Melted wax pooled at the top, and one run down the side.
  const side = rand() < 0.5 ? -1 : 1;
  ctx.fillStyle = mix(color, [255, 252, 245], 0.7);
  ctx.beginPath();
  ctx.ellipse(x, base - h + 0.4, w * 0.55, 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x + side * w * 0.5 - 0.7, base - h, 1.4, 3 + rand() * 4, 0.7);
  ctx.fill();
  // The wick, burnt dark.
  ctx.strokeStyle = "#2b2320";
  ctx.lineWidth = 0.8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, base - h);
  ctx.quadraticCurveTo(x + 0.2, base - h - 2, x + 0.6, base - h - 3.4);
  ctx.stroke();
  return { x: x + 0.6, y: base - h - 3.6 };
};

/** A fine grain over everything painted so far, so the cream reads as cream and not as smooth plastic. */
const grain = (ctx: CanvasRenderingContext2D, rand: Rand) => {
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rand() < 0.5 ? `rgba(255,255,255,${0.05 + rand() * 0.08})` : rgba(SHADE, 0.04 + rand() * 0.07);
    ctx.fillRect(rand() * GRID_W, 40 + rand() * (GRID_H - 40), 0.5 + rand() * 0.7, 0.5 + rand() * 0.7);
  }
  ctx.restore();
};

/** Rosettes piped round the rim of the top tier: the back half or the front half. */
const rimRosettes = (ctx: CanvasRenderingContext2D, front: boolean, px: number) => {
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2 + 0.13;
    if (Math.sin(angle) > 0 !== front) continue;
    rosette(ctx, CX + Math.cos(angle) * 44, 82 + Math.sin(angle) * 8.5, 4.6, ICING_WHITE, px);
  }
};

export const paintCake = (W: number, H: number): CakeArt => {
  const unit = W / GRID_W;
  const { canvas, ctx } = offscreen(W, H);
  ctx.scale(unit, H / GRID_H);
  const px = unit * 2; // offscreen canvases are 2× density
  const rand = seeded(918);

  // The plate: glazed white stoneware, resting on the surface.
  softShadow(ctx, CX, 211, 108, 15, 0.3);
  const rim = ctx.createLinearGradient(0, 192, 0, 216);
  rim.addColorStop(0, "#fbfaf7");
  rim.addColorStop(0.6, "#e4e2dd");
  rim.addColorStop(1, "#b9b7b2");
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.ellipse(CX, 205, 100, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  const well = ctx.createLinearGradient(0, 192, 0, 212);
  well.addColorStop(0, "#e9e7e2");
  well.addColorStop(1, "#f7f6f2");
  ctx.fillStyle = well;
  ctx.beginPath();
  ctx.ellipse(CX, 203, 88, 11.5, 0, 0, Math.PI * 2);
  ctx.fill();
  softShadow(ctx, CX, 198, 92, 13, 0.4);

  tierSide(ctx, 80, 128, 194, 17, ROSE, rand);
  tierIcing(ctx, 80, 128, 194, 17, ICING_WHITE, rand, px);
  shellBorder(ctx, 80, 193, 17, ICING_WHITE, px);

  // Where the top tier sits on the bottom one, the cream is in shadow.
  softShadow(ctx, CX, 129, 64, 15, 0.38);
  tierSide(ctx, 52, 82, 128, 11, CREAM, rand);
  tierIcing(ctx, 52, 82, 128, 11, ICING_ROSE, rand, px);
  shellBorder(ctx, 52, 127.5, 11, ICING_WHITE, px);

  // Strawberries along the ledge in front of the top tier, one of them cut, with a rosette between each.
  [0.1, 0.27, 0.43, 0.57, 0.73, 0.9].forEach((t, i) => {
    const angle = Math.PI - t * Math.PI;
    const x = CX + Math.cos(angle) * 68;
    const y = 132 + Math.sin(angle) * 12;
    if (i % 2) rosette(ctx, x, y + 1, 6, ICING_WHITE, px);
    else strawberry(ctx, x, y, 7, i === 2, rand, px);
  });

  // Rosettes round the back of the rim, then the candles, then rosettes round the front.
  rimRosettes(ctx, false, px);
  const spots = [[-24, -2], [-12, 3], [0, -3.5], [12, 3], [24, -2]].sort((a, b) => a[1] - b[1]);
  const flames: Flame[] = spots.map(([dx, dy], i) => {
    const tip = candle(ctx, CX + dx, 84 + dy, CANDLE_COLORS[i], rand, px);
    return { x: tip.x * unit, y: tip.y * (H / GRID_H), phase: rand() * 10 };
  });
  rimRosettes(ctx, true, px);

  grain(ctx, rand);
  return { image: canvas, flames, unit };
};

let glow: HTMLCanvasElement | null = null;
const flameGlow = () => glow ??= glowSprite(64, [[0, "rgba(255,220,140,.9)"], [0.25, "rgba(255,180,80,.35)"], [1, "rgba(255,160,60,0)"]]);

/** A candle flame: a teardrop, white-hot at the base, orange at the tip, swaying and stretching a little. */
const drawFlame = (ctx: CanvasRenderingContext2D, flame: Flame, unit: number, time: number) => {
  const flicker = 1 + 0.12 * Math.sin(time * 13 + flame.phase) + 0.06 * Math.sin(time * 23 + flame.phase * 2);
  const lean = Math.sin(time * 3.1 + flame.phase) * 0.12;
  const h = 11 * unit * flicker;
  const w = 3.6 * unit;
  ctx.save();
  ctx.translate(flame.x, flame.y);
  ctx.rotate(lean);
  const fire = ctx.createRadialGradient(0, -h * 0.25, 0, 0, -h * 0.35, h * 0.8);
  fire.addColorStop(0, "rgba(255,255,240,1)");
  fire.addColorStop(0.35, "rgba(255,214,110,.95)");
  fire.addColorStop(1, "rgba(255,120,40,.6)");
  ctx.fillStyle = fire;
  ctx.beginPath();
  ctx.moveTo(0, -h);
  ctx.bezierCurveTo(w * 0.9, -h * 0.45, w, 0, 0, h * 0.12);
  ctx.bezierCurveTo(-w, 0, -w * 0.9, -h * 0.45, 0, -h);
  ctx.fill();
  ctx.fillStyle = "rgba(90,140,255,.55)";
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.05, w * 0.35, h * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

/** The cake in the hero. It can be hidden, or dragged around within the top section of the page. */
export const cakeItem = (intro: boolean): DecorItem => {
  let time = 0;
  let art: CakeArt | null = null;
  let size = { w: 0, h: 0 };
  return {
    id: "cake",
    layer: "back",
    drag: "free",
    live: newLive(),
    place(width) {
      const spot = heroSpot(width, GRID_W / GRID_H, (sideBySide, heroHeight) =>
        sideBySide ? Math.min(Math.max(heroHeight * 0.42, 220), 320) : Math.min(Math.max(width * 0.42, 170), 230));
      if (!spot) return null;
      if (!art || size.w !== spot.w || size.h !== spot.h) { art = paintCake(spot.w, spot.h); size = { w: spot.w, h: spot.h }; }
      return spot;
    },
    bounds: heroBounds,
    grip: (box) => ({ x: box.w * 0.04, y: box.h * 0.2, w: box.w * 0.92, h: box.h * 0.78 }),
    step(dt) { time += dt; },
    draw(ctx, dark, box) {
      if (!art) return;
      const fade = intro ? easeOut(time / 1.4) : 1;
      ctx.globalAlpha = fade;
      ctx.drawImage(art.image, 0, 0, box.w, box.h);
      // Warm glow round each flame; on the dark page it adds up like real candlelight.
      const sprite = flameGlow();
      ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
      for (const flame of art.flames) {
        const size = (dark ? 46 : 30) * art.unit * (1 + 0.08 * Math.sin(time * 9 + flame.phase));
        ctx.globalAlpha = fade * (dark ? 0.8 : 0.45);
        ctx.drawImage(sprite, flame.x - size / 2, flame.y - size * 0.62, size, size);
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = fade;
      for (const flame of art.flames) drawFlame(ctx, flame, art.unit, time);
      ctx.globalAlpha = 1;
    },
  };
};
