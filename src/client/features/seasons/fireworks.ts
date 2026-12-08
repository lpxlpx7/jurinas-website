/*
 * A summer fireworks display (hanabi taikai) for the opening of a fresh visit, straight over the page:
 * shells climb on golden trails and break into peonies, chrysanthemums with long tails, drooping golden willows
 * and rings, and a finale of several at once. On the light theme the colours are deeper so they show on white.
 */
import type { FallEffect } from "./layer.ts";
import { clamp01, glowSprite, pick, random } from "./util.ts";

type Kind = "peony" | "chrysanthemum" | "willow" | "ring";
type Shell = { x: number; y: number; vx: number; vy: number; burstY: number; kind: Kind; colors: string[] };
type Spark = {
  x: number; y: number; vx: number; vy: number; age: number; life: number;
  color: string; drag: number; gravity: number; tail: number; glitter: boolean;
};
type Flash = { x: number; y: number; age: number; size: number };

/** Classic firework colours: red, gold, green, blue, purple, silver, pink. Given as "r,g,b". */
const COLORS = ["255,80,70", "255,196,80", "90,230,120", "90,160,255", "190,120,255", "235,240,255", "255,120,200"];
const GOLD = "255,190,90";
/** The same colours for the light page: added light vanishes on white, so these are deeper, and silver turns steel blue. */
const ON_LIGHT: Record<string, string> = {
  "255,80,70": "225,40,40", "255,196,80": "230,140,0", "90,230,120": "20,160,70", "90,160,255": "30,100,230",
  "190,120,255": "130,60,220", "235,240,255": "90,110,160", "255,120,200": "220,50,140", [GOLD]: "220,130,10",
};

/** Launch times in seconds after the page opens, ending in a finale of five together. */
const SCHEDULE = [0.25, 0.9, 1.4, 2.1, 2.5, 3.2, 3.7, 4.3, 5.1, 5.15, 5.2, 5.3, 5.35];

/** Shells climb against this, so they slow to a stop right where they break. */
const SHELL_GRAVITY = 420;

let glow: HTMLCanvasElement | null = null;
const flashSprite = () => glow ??= glowSprite(128, [[0, "rgba(255,245,220,.9)"], [0.2, "rgba(255,220,170,.35)"], [0.6, "rgba(255,190,120,.08)"], [1, "rgba(255,190,120,0)"]]);

export const createFireworks = (): FallEffect => {
  let time = 0;
  let next = 0;
  let width = 0;
  let height = 0;
  let shells: Shell[] = [];
  let sparks: Spark[] = [];
  let flashes: Flash[] = [];

  const launch = (finale: boolean) => {
    const kind: Kind = finale ? pick<Kind>(["peony", "chrysanthemum", "willow"]) : pick<Kind>(["peony", "peony", "chrysanthemum", "chrysanthemum", "willow", "ring"]);
    const two = Math.random() < 0.35;
    const colors = kind === "willow" ? [GOLD] : two ? [pick(COLORS), pick(COLORS)] : [pick(COLORS)];
    const x = width * random(0.15, 0.85);
    const burstY = height * random(0.14, 0.42);
    // Just fast enough to coast up to burstY.
    const rise = height + 10 - burstY;
    shells.push({ x, y: height + 10, vx: random(-20, 20), vy: -Math.sqrt(2 * SHELL_GRAVITY * rise), burstY, kind, colors });
  };

  const burst = (shell: Shell) => {
    const scale = Math.max(0.65, Math.min(width, height * 1.4) / 1000);
    const count = shell.kind === "ring" ? 48 : shell.kind === "willow" ? 70 : 90;
    const speed = (shell.kind === "willow" ? 190 : shell.kind === "ring" ? 230 : 260) * scale;
    const tilt = random(0, Math.PI);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + random(-0.04, 0.04);
      let vx: number;
      let vy: number;
      if (shell.kind === "ring") {
        // A flat ring seen at an angle: an ellipse, tilted.
        const ex = Math.cos(angle) * speed;
        const ey = Math.sin(angle) * speed * 0.45;
        vx = ex * Math.cos(tilt) - ey * Math.sin(tilt);
        vy = ex * Math.sin(tilt) + ey * Math.cos(tilt);
      } else {
        // A sphere seen from outside: points spread across a disc, not only round its edge.
        const reach = speed * Math.sqrt(1 - random(0, 1) ** 2) * random(0.92, 1.05);
        vx = Math.cos(angle) * reach;
        vy = Math.sin(angle) * reach;
      }
      const willow = shell.kind === "willow";
      sparks.push({
        x: shell.x, y: shell.y, vx, vy,
        age: 0,
        life: willow ? random(2, 2.6) : shell.kind === "chrysanthemum" ? random(1.5, 2) : random(1.1, 1.6),
        color: shell.colors[i % shell.colors.length],
        drag: willow ? 1.6 : 1.25,
        gravity: willow ? 70 : 48,
        tail: willow ? 0.16 : shell.kind === "chrysanthemum" ? 0.11 : 0.045,
        glitter: willow || Math.random() < 0.25,
      });
    }
    flashes.push({ x: shell.x, y: shell.y, age: 0, size: 260 * scale });
  };

  return {
    resize(w, h) {
      width = w;
      height = h;
    },

    step(dt) {
      time += dt;
      while (next < SCHEDULE.length && time >= SCHEDULE[next]) {
        launch(SCHEDULE[next] >= 5);
        next++;
      }

      for (const shell of shells) {
        shell.vy += SHELL_GRAVITY * dt;
        shell.x += shell.vx * dt;
        shell.y += shell.vy * dt;
        // The rising trail: a few gold sparks dropping off behind.
        if (Math.random() < 0.8) {
          sparks.push({
            x: shell.x + random(-1, 1), y: shell.y + 4, vx: random(-15, 15), vy: random(10, 40),
            age: 0, life: random(0.3, 0.6), color: GOLD, drag: 2, gravity: 60, tail: 0, glitter: true,
          });
        }
      }
      const bursting = shells.filter((shell) => shell.vy >= 0 || shell.y <= shell.burstY);
      bursting.forEach(burst);
      shells = shells.filter((shell) => !bursting.includes(shell));

      for (const spark of sparks) {
        spark.age += dt;
        const drag = Math.exp(-spark.drag * dt);
        spark.vx *= drag;
        spark.vy = spark.vy * drag + spark.gravity * dt;
        spark.x += spark.vx * dt;
        spark.y += spark.vy * dt;
      }
      sparks = sparks.filter((spark) => spark.age < spark.life);
      for (const flash of flashes) flash.age += dt;
      flashes = flashes.filter((flash) => flash.age < 0.5);

      return next < SCHEDULE.length || shells.length > 0 || sparks.length > 0;
    },

    draw(ctx, dark) {
      // On the dark page light adds up like the real thing; on the light page it's painted on instead.
      ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
      const sprite = flashSprite();
      for (const flash of flashes) {
        ctx.globalAlpha = (1 - flash.age / 0.5) ** 2 * (dark ? 1 : 0.35);
        const size = flash.size * (0.6 + flash.age);
        ctx.drawImage(sprite, flash.x - size / 2, flash.y - size / 2, size, size);
      }

      ctx.lineCap = "round";
      for (const spark of sparks) {
        const left = 1 - spark.age / spark.life;
        // Burning out: fades over the last part of its life, and glittering ones twinkle as they go.
        let alpha = clamp01(left * 2.2);
        if (spark.glitter && left < 0.6) alpha *= Math.random() < 0.5 ? 1 : 0.2;
        if (alpha <= 0.02) continue;
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = `rgb(${dark ? spark.color : ON_LIGHT[spark.color] ?? spark.color})`;
        ctx.lineWidth = (spark.tail ? 1.8 : 1.4) * (dark ? 1 : 1.25);
        ctx.beginPath();
        // The tail is where it was a moment ago, so faster sparks leave longer streaks.
        ctx.moveTo(spark.x - spark.vx * spark.tail - 0.5, spark.y - spark.vy * spark.tail);
        ctx.lineTo(spark.x, spark.y);
        ctx.stroke();
      }
      // The shells themselves: bright points climbing.
      ctx.fillStyle = dark ? "rgb(255,236,190)" : "rgb(220,130,10)";
      ctx.globalAlpha = 1;
      for (const shell of shells) {
        ctx.beginPath();
        ctx.arc(shell.x, shell.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    },
  };
};
