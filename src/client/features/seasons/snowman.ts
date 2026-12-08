/*
 * A snowman standing in the snow at the foot of the page, beside the big heap at the left: three balls of
 * matte snow, coal eyes, smile and buttons, a carrot nose, stick arms, a striped scarf and a knitted beanie
 * with a fluffy pom-pom. Painted once per theme. It can be hidden like the other decorations.
 */
import { snowHeapX, snowSurface } from "./ground.ts";
import { newLive, type DecorItem } from "./layer.ts";
import { easeOut, mix, offscreen, seeded } from "./util.ts";

/** Drawn on a 100 × 136 grid, scaled to the real size. */
const GRID_W = 100;
const GRID_H = 136;
const CX = 50;
const HEIGHT = 124;
/** How far its bottom ball sinks into the snow. */
const SUNK = 9;

type Rand = () => number;

/** A ball of snow: lit from the upper left, cool blue underneath, casting a soft shadow on what's below. */
const ball = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, dark: boolean, px: number) => {
  ctx.save();
  ctx.shadowColor = dark ? "rgba(10,20,50,.5)" : "rgba(100,125,175,.35)";
  ctx.shadowBlur = 6 * px;
  ctx.shadowOffsetY = 2 * px;
  const snow = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r * 1.08);
  snow.addColorStop(0, dark ? "#f1f5fb" : "#ffffff");
  snow.addColorStop(0.5, dark ? "#d9e2ef" : "#f6f8fc");
  snow.addColorStop(1, dark ? "#8d9fbd" : "#cbd7ea");
  ctx.fillStyle = snow;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

const coal = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  const lump = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, 0, x, y, r);
  lump.addColorStop(0, "#5a5a60");
  lump.addColorStop(1, "#141416");
  ctx.fillStyle = lump;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.88, 0.4, 0, Math.PI * 2);
  ctx.fill();
};

/** A bare twig of an arm, with a couple of little side twigs. */
const arm = (ctx: CanvasRenderingContext2D, from: [number, number], to: [number, number], side: number) => {
  ctx.strokeStyle = "#5b3d27";
  ctx.lineCap = "round";
  ctx.lineWidth = 2.2;
  const [x0, y0] = from;
  const [x1, y1] = to;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 3, x1, y1);
  ctx.stroke();
  ctx.lineWidth = 1.4;
  for (const [t, dx, dy] of [[0.62, -2 * side, -8], [0.8, 6 * side, -3]]) {
    const bx = x0 + (x1 - x0) * t;
    const by = y0 + (y1 - y0) * t + 1.5;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + dx, by + dy);
    ctx.stroke();
  }
};

/** The beanie: a knitted dome with a ribbed turned-up brim, and a big fluffy pom-pom on top. */
const beanie = (ctx: CanvasRenderingContext2D, rand: Rand, dark: boolean, px: number) => {
  const red = [196, 52, 58];
  // Pulled down to just above the eyes.
  const crownTop = 21;
  const brimY = 35;

  ctx.save();
  ctx.shadowColor = "rgba(40,10,10,.3)";
  ctx.shadowBlur = 3 * px;
  ctx.shadowOffsetY = 1.2 * px;
  // The crown: slightly slouched to one side.
  const crown = new Path2D();
  crown.moveTo(CX - 14, brimY);
  crown.bezierCurveTo(CX - 15, crownTop + 2, CX - 4, crownTop - 3, CX + 5, crownTop);
  crown.bezierCurveTo(CX + 13, crownTop + 3, CX + 15, brimY - 6, CX + 14, brimY);
  crown.closePath();
  const wool = ctx.createLinearGradient(CX - 14, 0, CX + 14, 0);
  wool.addColorStop(0, mix(red, [40, 10, 10], 0.25));
  wool.addColorStop(0.4, mix(red, [255, 220, 210], 0.15));
  wool.addColorStop(1, mix(red, [40, 10, 10], 0.35));
  ctx.fillStyle = wool;
  ctx.fill(crown);
  ctx.restore();

  // Knitted texture: rows of little V stitches, and a white band of snowflake-ish dots.
  ctx.save();
  ctx.clip(crown);
  ctx.strokeStyle = "rgba(90,15,20,.45)";
  ctx.lineWidth = 0.55;
  for (let y = crownTop; y < brimY; y += 2.4) {
    for (let x = CX - 16 + ((y / 2.4) % 2) * 1.2; x < CX + 16; x += 2.4) {
      ctx.beginPath();
      ctx.moveTo(x - 0.9, y - 0.8);
      ctx.lineTo(x, y + 0.6);
      ctx.lineTo(x + 0.9, y - 0.8);
      ctx.stroke();
    }
  }
  ctx.fillStyle = "rgba(250,246,240,.9)";
  ctx.fillRect(CX - 16, brimY - 7.5, 32, 3);
  ctx.fillStyle = mix(red, [0, 0, 0], 0.1);
  for (let x = CX - 14; x < CX + 15; x += 4) ctx.fillRect(x, brimY - 6.6, 1.3, 1.3);
  ctx.restore();

  // The brim: a thick ribbed band, wider than the crown.
  ctx.save();
  ctx.shadowColor = "rgba(40,10,10,.35)";
  ctx.shadowBlur = 2.5 * px;
  ctx.shadowOffsetY = 1.2 * px;
  ctx.fillStyle = mix(red, [255, 230, 220], 0.08);
  ctx.beginPath();
  ctx.roundRect(CX - 16, brimY - 2, 32, 7.5, 3.5);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "rgba(90,15,20,.5)";
  ctx.lineWidth = 0.8;
  for (let x = CX - 14.5; x < CX + 15; x += 2) {
    ctx.beginPath();
    ctx.moveTo(x, brimY - 1);
    ctx.lineTo(x, brimY + 4.6);
    ctx.stroke();
  }

  // Pom-pom: a soft ball made of hundreds of short wool fibres sticking out every way.
  const [px0, py0, pr] = [CX + 6, crownTop - 2, 7.5];
  ctx.save();
  ctx.shadowColor = "rgba(60,40,40,.3)";
  ctx.shadowBlur = 3 * px;
  ctx.shadowOffsetY = 1 * px;
  ctx.fillStyle = dark ? "#e8e4de" : "#f4f1ec";
  ctx.beginPath();
  ctx.arc(px0, py0, pr * 0.82, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.lineCap = "round";
  for (let i = 0; i < 260; i++) {
    const angle = rand() * Math.PI * 2;
    const start = rand() ** 0.5 * pr * 0.7;
    const length = 1.5 + rand() * 2.8;
    const sx = px0 + Math.cos(angle) * start;
    const sy = py0 + Math.sin(angle) * start;
    // Fibres on the lower right sit in shade.
    const lit = 0.5 - 0.5 * Math.cos(angle + Math.PI * 0.75);
    const tone = Math.round(205 + 50 * (1 - lit) * (0.6 + rand() * 0.4));
    ctx.strokeStyle = `rgba(${tone},${tone - 4},${tone - 10},${0.55 + rand() * 0.45})`;
    ctx.lineWidth = 0.45 + rand() * 0.4;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(angle + (rand() - 0.5) * 0.8) * length, sy + Math.sin(angle + (rand() - 0.5) * 0.8) * length);
    ctx.stroke();
  }
};

/** A knitted scarf round the neck, red with white stripes, one end hanging down with a fringe. */
const scarf = (ctx: CanvasRenderingContext2D, px: number) => {
  const red = "#c3343c";
  ctx.save();
  ctx.shadowColor = "rgba(40,10,10,.3)";
  ctx.shadowBlur = 3 * px;
  ctx.shadowOffsetY = 1.5 * px;
  // The hanging end, behind the wrap.
  ctx.fillStyle = red;
  ctx.beginPath();
  ctx.moveTo(CX + 6, 62);
  ctx.lineTo(CX + 13, 63);
  ctx.quadraticCurveTo(CX + 15, 74, CX + 18, 84);
  ctx.lineTo(CX + 11, 86);
  ctx.quadraticCurveTo(CX + 8, 74, CX + 6, 62);
  ctx.fill();
  // The wrap round the neck.
  ctx.beginPath();
  ctx.moveTo(CX - 15, 58);
  ctx.quadraticCurveTo(CX, 62, CX + 15, 57);
  ctx.lineTo(CX + 15, 64);
  ctx.quadraticCurveTo(CX, 69, CX - 15, 65);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // White stripes across the hanging end, and a fringe.
  ctx.strokeStyle = "rgba(250,246,240,.92)";
  ctx.lineWidth = 1.6;
  for (const t of [0.35, 0.6]) {
    const y = 62 + t * 23;
    const x = CX + 6.5 + t * 9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 6.6, y - 0.8);
    ctx.stroke();
  }
  ctx.strokeStyle = red;
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 5; i++) {
    const x = CX + 11.4 + i * 1.5;
    const y = 85.8 - i * 0.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.3, y + 3);
    ctx.stroke();
  }
  // Knit texture on the wrap: soft vertical ribs.
  ctx.strokeStyle = "rgba(90,15,20,.35)";
  ctx.lineWidth = 0.5;
  for (let x = CX - 13; x < CX + 14; x += 2) {
    ctx.beginPath();
    ctx.moveTo(x, 59 + Math.abs(x - CX) * -0.02);
    ctx.lineTo(x, 65.5);
    ctx.stroke();
  }
};

const paintSnowman = (W: number, H: number, dark: boolean) => {
  const { canvas, ctx } = offscreen(W, H);
  const unit = W / GRID_W;
  ctx.scale(unit, H / GRID_H);
  const px = unit * 2;
  const rand = seeded(1225);

  // Arms go in first, so they look stuck into the sides of the middle ball.
  arm(ctx, [CX - 13, 78], [CX - 40, 60], -1);
  arm(ctx, [CX + 13, 80], [CX + 41, 66], 1);
  ball(ctx, CX, 112, 24, dark, px);
  ball(ctx, CX, 80, 17.5, dark, px);
  ball(ctx, CX, 48, 13.5, dark, px);
  for (const y of [74, 82, 90]) coal(ctx, CX - 0.5, y, 1.9);
  scarf(ctx, px);

  // Face: coal eyes and a smile, and a carrot nose pointing off to one side.
  coal(ctx, CX - 4.6, 45, 1.6);
  coal(ctx, CX + 4.2, 44.6, 1.6);
  for (let i = 0; i < 5; i++) {
    const angle = Math.PI * (0.25 + (i / 4) * 0.5);
    coal(ctx, CX + Math.cos(angle) * 6, 49.5 + Math.sin(angle) * 4.2, 0.9);
  }
  const carrot = ctx.createLinearGradient(0, 47, 0, 51);
  carrot.addColorStop(0, "#f59a3c");
  carrot.addColorStop(1, "#c9621a");
  ctx.fillStyle = carrot;
  ctx.beginPath();
  ctx.moveTo(CX - 0.5, 47);
  ctx.quadraticCurveTo(CX + 7, 48.6, CX + 14, 49.8);
  ctx.quadraticCurveTo(CX + 7, 50.6, CX - 0.5, 51.4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(120,50,10,.55)";
  ctx.lineWidth = 0.45;
  for (const x of [CX + 3, CX + 6.5]) {
    ctx.beginPath();
    ctx.moveTo(x, 48.3);
    ctx.lineTo(x + 0.4, 50.2);
    ctx.stroke();
  }

  beanie(ctx, rand, dark, px);

  // Standing in the snow: the bottom of the ball is cut off at the snow line, with a little snow banked up round it.
  const line = GRID_H - (SUNK * GRID_H) / HEIGHT;
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillRect(0, line + 1, GRID_W, GRID_H);
  ctx.restore();
  const bank = ctx.createLinearGradient(0, line - 5, 0, line + 2);
  bank.addColorStop(0, dark ? "#eef2f9" : "#ffffff");
  bank.addColorStop(1, dark ? "#c3cfe1" : "#eef2f8");
  ctx.save();
  ctx.shadowColor = dark ? "rgba(10,20,50,.45)" : "rgba(110,135,185,.3)";
  ctx.shadowBlur = 5 * px;
  ctx.shadowOffsetY = -1.5 * px;
  ctx.fillStyle = bank;
  ctx.beginPath();
  ctx.moveTo(CX - 34, line + 1);
  ctx.bezierCurveTo(CX - 26, line - 3, CX - 20, line - 6, CX - 8, line - 5);
  ctx.bezierCurveTo(CX + 4, line - 4, CX + 18, line - 7, CX + 26, line - 3);
  ctx.quadraticCurveTo(CX + 31, line - 1, CX + 36, line + 1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // A fine grain on the snow, so it doesn't look like plastic.
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rand() < 0.5 ? "rgba(255,255,255,.45)" : "rgba(110,135,180,.1)";
    ctx.fillRect(rand() * GRID_W, 30 + rand() * (GRID_H - 30), 0.5, 0.5);
  }
  ctx.restore();
  return canvas;
};

/** On the level snow just past the big heap at the left end of the ground. */
export const snowmanItem = (intro: boolean): DecorItem => {
  let time = 0;
  const painted: Partial<Record<"light" | "dark", { w: number; image: HTMLCanvasElement }>> = {};
  const art = (w: number, h: number, dark: boolean) => {
    const key = dark ? "dark" : "light";
    const cached = painted[key];
    if (cached && cached.w === w) return cached.image;
    const image = paintSnowman(w, h, dark);
    painted[key] = { w, image };
    return image;
  };

  return {
    id: "snowman",
    layer: "back",
    // Not movable: it stands where the snow is, and the snow isn't level.
    drag: "none",
    live: newLive(),
    place(width) {
      const h = width < 735 ? HEIGHT * 0.8 : HEIGHT;
      const w = (h * GRID_W) / GRID_H;
      const centre = Math.min(snowHeapX(width) + 250, width * 0.72);
      const surface = snowSurface(width, centre);
      if (surface === null) return null;
      return { x: centre - w / 2, y: surface + SUNK - h, w, h };
    },
    grip: (box) => ({ x: box.w * 0.15, y: box.h * 0.1, w: box.w * 0.7, h: box.h * 0.85 }),
    step(dt) { time += dt; },
    draw(ctx, dark, box) {
      ctx.globalAlpha = intro ? easeOut((time - 0.4) / 1.2) : 1;
      ctx.drawImage(art(Math.round(box.w), Math.round(box.h), dark), 0, 0, box.w, box.h);
      ctx.globalAlpha = 1;
    },
  };
};
