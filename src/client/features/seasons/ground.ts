/*
 * What's lying on the ground at the foot of every page, resting on the footer's top line.
 *   snow     winter and Christmas: one smooth heap of snow right across, deep at the left and right ends,
 *            sparkling. A snowman stands in it (see snowman.ts).
 *   leaves   autumn: maple and ginkgo leaves covering the ground right across, thicker in drifts.
 *   petals   spring: cherry petals scattered along the ground, gathered here and there.
 * They sit behind the page, so they never cover anything, and can be hidden like the other decorations.
 */
import { leafLooks } from "./autumn.ts";
import { newLive, type DecorItem } from "./layer.ts";
import { sakuraArt } from "./spring.ts";
import { easeOut, offscreen, pageBox, seeded } from "./util.ts";

export type Ground = "snow" | "leaves" | "petals";

/** Height of the strip, and how far it sinks below the footer line so it looks like it's resting there. */
const HEIGHT: Record<Ground, number> = { snow: 84, leaves: 36, petals: 30 };
const SINK = 5;

type Glint = { x: number; y: number; phase: number; rate: number; size: number };

/** How deep the snow lies at x: a layer everywhere, a big heap at the left, a smaller one at the right. */
const snowDepth = (width: number) => {
  const max = HEIGHT.snow - 20;
  const rand = seeded(7);
  const heaps = [
    { at: Math.min(0.1, 140 / width), height: max * 0.85, spread: 150 },
    { at: 0.86, height: max * 0.6, spread: 130 },
    { at: 0.45 + rand() * 0.1, height: max * 0.22, spread: 220 },
  ];
  const waves = Array.from({ length: 3 }, () => ({ k: 0.006 + rand() * 0.012, phase: rand() * 10, amp: 2 + rand() * 2.5 }));
  return (x: number) => {
    let d = 16;
    for (const heap of heaps) d += heap.height * Math.exp(-(((x - heap.at * width) / heap.spread) ** 2));
    for (const wave of waves) d += Math.sin(x * wave.k + wave.phase) * wave.amp;
    // A soft ceiling, so the tallest heap stays rounded instead of being cut off flat.
    return Math.max(10, max * Math.tanh(d / max));
  };
};

/**
 * Where the top of the snow is at page x, in page coordinates, for something to stand on it (the snowman).
 * Null when the page has no footer.
 */
/** Where the big heap at the left peaks, in page x. */
export const snowHeapX = (pageWidth: number) => Math.min(0.1, 140 / pageWidth) * pageWidth;

export const snowSurface = (pageWidth: number, x: number): number | null => {
  const footer = document.querySelector(".footer-directory");
  if (!footer) return null;
  return pageBox(footer).y - snowDepth(pageWidth)(x);
};

/**
 * Snow lying along the ground in one smooth heap: pure white on top, a cool blue lower down and in the hollows
 * on the shaded side of each rise, a soft edge against the page and a fine grain. Lots of tiny glints sparkle
 * on it (drawn live).
 */
const paintSnow = (w: number, h: number, dark: boolean, rand: () => number) => {
  const { canvas, ctx } = offscreen(w, h);
  const ground = h - SINK;
  const depth = snowDepth(w);
  const outline = new Path2D();
  outline.moveTo(-2, ground + 2);
  for (let x = -2; x <= w + 2; x += 3) outline.lineTo(x, ground - depth(x));
  outline.lineTo(w + 2, ground + 2);
  outline.closePath();

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, ground + 1.5); // nothing below the ground line
  ctx.clip();
  ctx.save();
  ctx.shadowColor = dark ? "rgba(0,0,0,.5)" : "rgba(90,110,155,.3)";
  ctx.shadowBlur = 12;
  const fill = ctx.createLinearGradient(0, ground - HEIGHT.snow, 0, ground);
  fill.addColorStop(0, dark ? "#eef2f9" : "#ffffff");
  fill.addColorStop(0.45, dark ? "#e2e9f4" : "#fbfcfe");
  fill.addColorStop(1, dark ? "#a3b3cd" : "#dde5f1");
  ctx.fillStyle = fill;
  ctx.fill(outline);
  ctx.restore();

  // The side of each rise facing away from the light (to the right) lies in soft blue shade, fading inwards.
  // The slope is measured over a wide span so it changes smoothly.
  ctx.clip(outline);
  const tone = dark ? "50,70,115" : "135,160,210";
  for (let x = 0; x < w; x += 2) {
    const slope = (depth(x + 24) - depth(x - 24)) / 48;
    if (slope >= -0.03) continue;
    const surface = ground - depth(x);
    const shade = ctx.createLinearGradient(0, surface, 0, surface + 40);
    shade.addColorStop(0, `rgba(${tone},${Math.min(0.2, -slope * 0.45)})`);
    shade.addColorStop(1, `rgba(${tone},0)`);
    ctx.fillStyle = shade;
    ctx.fillRect(x, surface, 2, 40);
  }
  ctx.restore();

  // A bright line along the top where the light catches the crest.
  ctx.strokeStyle = dark ? "rgba(255,255,255,.5)" : "rgba(255,255,255,1)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 3) ctx.lineTo(x, ground - depth(x) + 0.7);
  ctx.stroke();

  // Fine grain.
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  for (let i = 0; i < w * 5; i++) {
    ctx.fillStyle = rand() < 0.5 ? "rgba(255,255,255,.55)" : dark ? "rgba(40,60,100,.1)" : "rgba(120,145,190,.1)";
    ctx.fillRect(rand() * w, rand() * h, 0.6, 0.6);
  }
  ctx.restore();

  // Glints all over the surface, most near the top where the light falls.
  const glints: Glint[] = Array.from({ length: Math.round(w / 5) }, () => {
    const x = rand() * w;
    const d = depth(x);
    return { x, y: ground - d + 1.5 + rand() ** 2 * (d - 4), phase: rand() * 40, rate: 0.8 + rand() * 1.8, size: 1 + rand() ** 2.5 * 3 };
  });
  return { canvas, glints };
};

/** Things lying flat: seen from a low angle they're squashed top to bottom. Nearer (lower) ones are a bit larger. */
const paintScatter = (width: number, kind: "leaves" | "petals", rand: () => number) => {
  const h = HEIGHT[kind];
  const { canvas, ctx } = offscreen(width, h);
  const ground = h - SINK;
  // The ground seen at a low angle: a shallow band, the far edge at the top. Things lying on it are squashed
  // flat, and smaller and a little hazier the further back they are.
  const band = kind === "leaves" ? 20 : 16;
  // Density rises and falls along the ground, so it gathers in drifts; leaves cover all of it, petals leave gaps.
  const floor = kind === "leaves" ? 0.75 : 0.35;
  const drift = (x: number) => floor + (1 - floor) * (0.5 + 0.5 * Math.sin(x * 0.006 + 1) * Math.sin(x * 0.0023 + 4));
  const count = Math.round(width / (kind === "leaves" ? 1.6 : 3.5));
  const pieces: Array<{ x: number; y: number; far: number }> = [];
  while (pieces.length < count) {
    const x = rand() * width;
    if (rand() > drift(x)) continue;
    const far = rand(); // 0 at the front edge, 1 at the back
    pieces.push({ x, y: ground - 2 - far * band, far });
  }
  pieces.sort((a, b) => a.y - b.y);

  // Leaves lie close together and throw a faint shadow on the ground and on each other.
  const px = 2; // offscreen canvases are 2× density
  const leaves = kind === "leaves" ? leafLooks() : [];
  const petals = kind === "petals" ? sakuraArt().petals : [];
  for (const { x, y, far } of pieces) {
    const scale = 1 - far * 0.35;
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = kind === "leaves" ? "rgba(60,30,10,.3)" : "rgba(150,80,100,.18)";
    ctx.shadowBlur = 2 * px;
    ctx.shadowOffsetY = 1 * px;
    ctx.scale(1, 0.32 + rand() * 0.1);
    ctx.rotate(rand() * Math.PI * 2);
    if (kind === "leaves") {
      const look = leaves[Math.floor(rand() * leaves.length)];
      const size = (18 + rand() * 12) * scale;
      ctx.globalAlpha = 1 - far * 0.25;
      ctx.drawImage(rand() < 0.7 ? look.front : look.back, -size / 2, -size / 2, size, size);
    } else {
      const image = petals[Math.floor(rand() * petals.length)];
      const size = (11 + rand() * 7) * scale;
      ctx.globalAlpha = (0.8 + 0.2 * rand()) * (1 - far * 0.2);
      ctx.drawImage(image, -size / 2, -size / 2, size, size);
    }
    ctx.restore();
  }
  return canvas;
};

export const groundItem = (kind: Ground, intro: boolean): DecorItem => {
  const seed = { snow: 7, leaves: 11, petals: 13 }[kind];
  let time = 0;
  let painted: { width: number; dark: boolean; image: HTMLCanvasElement; glints: Glint[] } | null = null;

  const paint = (width: number, dark: boolean) => {
    if (painted && painted.width === width && (kind !== "snow" || painted.dark === dark)) return painted;
    const rand = seeded(seed);
    if (kind === "snow") {
      const { canvas, glints } = paintSnow(width, HEIGHT.snow, dark, rand);
      painted = { width, dark, image: canvas, glints };
    } else {
      painted = { width, dark, image: paintScatter(width, kind, rand), glints: [] };
    }
    return painted;
  };

  return {
    id: `ground-${kind}`,
    layer: "back",
    drag: "none",
    live: newLive(),
    place(width) {
      const footer = document.querySelector(".footer-directory");
      if (!footer) return null;
      return { x: 0, y: pageBox(footer).y - HEIGHT[kind] + SINK, w: width, h: HEIGHT[kind] };
    },
    // Only the lower part counts for hovering, so the hide button doesn't pop up over the page above.
    grip: (box) => ({ x: 0, y: box.h * 0.45, w: box.w, h: box.h * 0.55 }),
    step(dt) { time += dt; },
    draw(ctx, dark, box) {
      const art = paint(Math.round(box.w), dark);
      const fade = intro ? easeOut(time / 1.4) : 1;
      ctx.globalAlpha = fade * (dark && kind !== "snow" ? 0.85 : 1);
      ctx.drawImage(art.image, 0, 0, box.w, box.h);
      // Glints: each twinkles on and off; the bigger ones flare into a little four-pointed star.
      for (const glint of art.glints) {
        const flare = Math.max(0, Math.sin(time * glint.rate + glint.phase)) ** 6;
        if (flare < 0.04) continue;
        ctx.globalAlpha = fade * flare;
        ctx.fillStyle = dark ? "#ffffff" : "#7fa6e0";
        const r = glint.size * (0.6 + 0.6 * flare);
        if (glint.size < 1.8) {
          ctx.beginPath();
          ctx.arc(glint.x, glint.y, r * 0.55, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }
        ctx.beginPath();
        ctx.moveTo(glint.x, glint.y - r * 1.4);
        ctx.lineTo(glint.x + r * 0.2, glint.y - r * 0.2);
        ctx.lineTo(glint.x + r * 1.4, glint.y);
        ctx.lineTo(glint.x + r * 0.2, glint.y + r * 0.2);
        ctx.lineTo(glint.x, glint.y + r * 1.4);
        ctx.lineTo(glint.x - r * 0.2, glint.y + r * 0.2);
        ctx.lineTo(glint.x - r * 1.4, glint.y);
        ctx.lineTo(glint.x - r * 0.2, glint.y - r * 0.2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
  };
};
