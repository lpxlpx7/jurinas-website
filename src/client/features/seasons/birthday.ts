/*
 * Jurina's birthday, 18 September. It lasts as long as it's the 18th anywhere from New Zealand to Hawaii:
 * from midnight in Auckland (the first big city to reach the day) until midnight in Honolulu (among the last).
 * A cake stands in the hero all day (see cake.ts). On opening the page: ta-da! Party poppers fire confetti
 * from both bottom corners, more rains down from the top, and a birthday wish pops up in the middle, then
 * everything settles and fades away.
 */
import { currentLanguage } from "../../core/language.ts";
import { translations } from "../../../shared/translations.ts";
import type { FallEffect } from "./layer.ts";
import { clamp01, pick, random } from "./util.ts";

const BIRTHDAY = "09-18";

/** The month and day ("09-18") at `date` in the given time zone. */
const monthDayIn = (date: Date, timeZone: string) => {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, month: "2-digit", day: "2-digit" }).formatToParts(date);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("month")}-${part("day")}`;
};

/** True from the start of 18 September in Auckland to the end of it in Honolulu. */
export const isBirthday = (date: Date): boolean => {
  try {
    return monthDayIn(date, "Pacific/Auckland") >= BIRTHDAY && monthDayIn(date, "Pacific/Honolulu") <= BIRTHDAY;
  } catch {
    // No time-zone data: go by the visitor's own calendar.
    return date.getMonth() === 8 && date.getDate() === 18;
  }
};

const COLORS = ["#ff5e7e", "#ffb703", "#3ec1d3", "#8e7dff", "#46d39a", "#ff8fab", "#ffe66d", "#4d96ff"];
const GRAVITY = 760;
/** Air drag: confetti slows quickly after the pop and then flutters down at a gentle speed. */
const DRAG = 3.2;

type Piece = {
  x: number; y: number; vx: number; vy: number;
  w: number; h: number; color: string; shape: "rect" | "dot" | "strip";
  angle: number; spin: number; flip: number; flipSpeed: number; sway: number;
  /** Seconds until it appears (so a burst comes out over a moment, not all in one frame). */
  delay: number;
};

const piece = (x: number, y: number, vx: number, vy: number, delay: number): Piece => {
  const roll = Math.random();
  const shape: Piece["shape"] = roll < 0.18 ? "dot" : roll < 0.4 ? "strip" : "rect";
  return {
    x, y, vx, vy, delay,
    w: shape === "dot" ? random(5, 8) : shape === "strip" ? random(3, 4) : random(7, 11),
    h: shape === "dot" ? 0 : shape === "strip" ? random(14, 22) : random(4, 7),
    color: pick(COLORS),
    shape,
    angle: random(0, Math.PI * 2),
    spin: random(-6, 6),
    flip: random(0, Math.PI * 2),
    flipSpeed: random(5, 11),
    sway: random(0, Math.PI * 2),
  };
};

/** When the wish pops in, how long it stays, and how long it takes to fade. */
const WISH_IN = 0.3;
const WISH_HOLD = 3.2;
const WISH_FADE = 0.9;

/** Overshoots a little past 1 and settles back, for the "pop". */
const popOut = (t: number) => {
  const x = clamp01(t);
  const c = 1.9;
  return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2;
};

export const createBirthday = (): FallEffect => {
  let pieces: Piece[] = [];
  let time = 0;
  let width = 0;
  let height = 0;

  const burst = () => {
    const scale = Math.max(0.75, Math.min(height / 820, 1.25));
    const count = Math.min(140, Math.round(width / 9));
    // Two poppers in the bottom corners, aimed up and in.
    for (const side of [-1, 1]) {
      const fromX = side < 0 ? -10 : width + 10;
      const delay = side < 0 ? 0.05 : 0.2;
      for (let i = 0; i < count; i++) {
        const aim = random(0.95, 1.35); // radians from the horizontal
        const speed = random(1100, 2100) * scale;
        pieces.push(piece(fromX, height + 10, -side * Math.cos(aim) * speed, -Math.sin(aim) * speed, delay + random(0, 0.12)));
      }
    }
    // Then a sprinkle from above, across the whole width.
    for (let i = 0; i < count; i++) {
      pieces.push(piece(random(0, width), random(-60, -10), random(-60, 60), random(40, 160), random(0.45, 1.6)));
    }
  };

  const drawWish = (ctx: CanvasRenderingContext2D, dark: boolean) => {
    const t = time - WISH_IN;
    if (t <= 0) return;
    const fade = 1 - clamp01((t - WISH_HOLD) / WISH_FADE);
    if (fade <= 0) return;
    const text = translations[currentLanguage()].birthdayWish;
    const size = Math.max(28, Math.min(width * 0.075, 76));
    const family = getComputedStyle(document.body).fontFamily || "sans-serif";
    ctx.save();
    ctx.translate(width / 2, height * 0.42);
    const scale = popOut(t / 0.55);
    ctx.scale(scale, scale);
    ctx.globalAlpha = fade * clamp01(t / 0.12);
    ctx.font = `700 ${size}px ${family}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // Shrink it to fit narrow screens.
    const room = width - 40;
    const measured = ctx.measureText(text).width;
    if (measured > room) ctx.scale(room / measured, room / measured);
    const gradient = ctx.createLinearGradient(-measured / 2, 0, measured / 2, 0);
    gradient.addColorStop(0, "#ff5e7e");
    gradient.addColorStop(0.35, "#ffb703");
    gradient.addColorStop(0.7, "#3ec1d3");
    gradient.addColorStop(1, "#8e7dff");
    ctx.shadowColor = dark ? "rgba(0,0,0,.55)" : "rgba(0,0,0,.18)";
    ctx.shadowBlur = size * 0.35;
    ctx.shadowOffsetY = size * 0.06;
    ctx.lineJoin = "round";
    ctx.lineWidth = size * 0.12;
    ctx.strokeStyle = dark ? "rgba(20,20,24,.85)" : "rgba(255,255,255,.95)";
    ctx.strokeText(text, 0, 0);
    ctx.shadowColor = "transparent";
    ctx.fillStyle = gradient;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  };

  return {
    resize(w, h) {
      width = w;
      height = h;
      if (!pieces.length) burst();
    },

    step(dt, w, h) {
      time += dt;
      let falling = false;
      for (const p of pieces) {
        if (p.delay > 0) { p.delay -= dt; falling = true; continue; }
        p.vy += GRAVITY * dt;
        const drag = Math.exp(-DRAG * dt);
        p.vx *= drag;
        p.vy *= drag;
        p.sway += dt * 2.4;
        p.x += (p.vx + Math.sin(p.sway) * 38) * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;
        p.flip += p.flipSpeed * dt;
        if (p.y < h + 30 && p.x > -60 && p.x < w + 60) falling = true;
      }
      return falling || time < WISH_IN + WISH_HOLD + WISH_FADE;
    },

    draw(ctx, dark) {
      ctx.globalAlpha = 1;
      for (const p of pieces) {
        if (p.delay > 0) continue;
        ctx.fillStyle = p.color;
        if (p.shape === "dot") {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.w / 2, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        // Turning over in the air: squashing one side reads as the paper flipping.
        ctx.scale(1, Math.cos(p.flip));
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      drawWish(ctx, dark);
    },
  };
};
