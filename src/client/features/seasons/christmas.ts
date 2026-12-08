import { preloadBells, ringBells } from "./bells.ts";
import { newLive, type DecorItem, type Scene } from "./layer.ts";
import { drawLights, layoutLights, type LightString } from "./lights.ts";
import { createSnow } from "./snow.ts";
import { groundItem } from "./ground.ts";
import { snowmanItem } from "./snowman.ts";
import { paintTree, type TreeArt } from "./tree.ts";
import { clamp01, easeInOut, easeOut, glowSprite, headerHeight, heroBounds, heroSpot } from "./util.ts";

const DROP_SECONDS = 1.1;
/** On a fresh visit a gust catches the lights just as they settle, and they swing for a few seconds. */
const GUST_AT = DROP_SECONDS * 0.85;
/** The tree's star flashes once every this many seconds. */
const STAR_PERIOD = 6;

/** A gust: a quick push, then a few swings back and forth that die away. 0 before it arrives. */
const gust = (s: number) => (s <= 0 ? 0 : Math.sin((s * Math.PI * 2) / 1.7) * Math.exp(-s / 1.5) * clamp01(s / 0.3));
/** Tree fairy lights: warm white, then red, gold and blue. */
const TREE_LIGHTS = ["255,236,170", "255,120,110", "255,200,90", "130,190,255"];

let glows: HTMLCanvasElement[] | null = null;
const treeGlows = () => glows ??= TREE_LIGHTS.map((rgb) => glowSprite(48, [[0, `rgba(${rgb},1)`], [0.2, `rgba(${rgb},.6)`], [0.5, `rgba(${rgb},.14)`], [1, `rgba(${rgb},0)`]]));

/** The string of lights across the top of the page, just under the header. It can be hidden but not moved. */
const lightsItem = (intro: boolean): DecorItem => {
  let time = 0;
  let string: LightString | null = null;
  return {
    id: "lights",
    layer: "front",
    drag: "none",
    live: newLive(),
    place(width) {
      string = layoutLights(width);
      // Starts a few pixels under the header so the cable's fixing points are tucked out of sight.
      return { x: 0, y: headerHeight() - 6, w: width, h: string.sag + 62 };
    },
    grip: (box) => ({ x: 0, y: 6, w: box.w, h: box.h - 26 }),
    step(dt) { time += dt; },
    draw(ctx, dark, box) {
      if (!string) return;
      const drop = intro ? easeInOut(time / DROP_SECONDS) : 1;
      ctx.save();
      // On a fresh visit the string lowers into place from under the header.
      ctx.translate(0, 4 - (1 - drop) * box.h);
      // The cable moves first; the bulbs hanging from it follow a moment later.
      const swing = intro ? gust(time - GUST_AT) : 0;
      const bulbSwing = intro ? gust(time - GUST_AT - 0.18) : 0;
      drawLights(ctx, string, time, dark, swing, bulbSwing);
      ctx.restore();
    },
  };
};

/**
 * The Christmas tree. On the home page it stands between the greeting and the portrait, behind both;
 * other pages have no room for it. It can be hidden, or dragged around within that top section of the page.
 */
const treeItem = (intro: boolean): DecorItem => {
  let time = 0;
  let art: TreeArt | null = null;
  let size = { w: 0, h: 0 };
  /** When the bells last started (tree time) and how long they ring; the tree rocks and the star flashes meanwhile. */
  let ringFrom = -Infinity;
  let ringFor = 0;
  return {
    id: "tree",
    layer: "back",
    drag: "free",
    live: newLive(),
    place(width) {
      const spot = heroSpot(width, 0.75, (sideBySide, heroHeight) =>
        sideBySide ? Math.min(Math.max(heroHeight * 0.62, 300), 480) : Math.min(Math.max(width * 0.6, 230), 320));
      if (!spot) return null;
      void preloadBells();
      if (!art || size.w !== spot.w || size.h !== spot.h) { art = paintTree(spot.w, spot.h); size = { w: spot.w, h: spot.h }; }
      return spot;
    },
    bounds: heroBounds,
    grip: (box) => ({ x: box.w * 0.12, y: box.h * 0.06, w: box.w * 0.76, h: box.h * 0.92 }),
    step(dt) { time += dt; },
    onTap() {
      const length = ringBells();
      if (length === null) return; // still ringing: no second ring on top
      ringFrom = time;
      ringFor = length;
    },
    draw(ctx, dark, box) {
      if (!art) return;
      const rung = time - ringFrom;
      const ringing = rung < ringFor;
      ctx.save();
      if (ringing) {
        // Rocks gently on its foot, settling as the ring dies away.
        const angle = Math.sin(rung * 7) * 0.022 * (1 - rung / ringFor);
        ctx.translate(box.w / 2, box.h);
        ctx.rotate(angle);
        ctx.translate(-box.w / 2, -box.h);
      }
      ctx.globalAlpha = intro ? easeOut(time / 1.4) : 1;
      ctx.drawImage(art.image, 0, 0, box.w, box.h);

      const fade = ctx.globalAlpha;
      const sprites = treeGlows();
      const unit = box.w / 220;
      ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
      for (const light of art.lights) {
        // While the bell rings the lights twinkle quickly and brighter.
        const on = ringing ? 0.7 + 0.3 * Math.sin(time * 6 + light.phase) ** 2 : 0.55 + 0.45 * Math.sin(time * 1.3 + light.phase) ** 2;
        const glow = (dark ? 26 : 20) * unit;
        ctx.globalAlpha = fade * on * (dark ? 0.9 : 0.8);
        ctx.drawImage(sprites[light.hue], light.x - glow / 2, light.y - glow / 2, glow, glow);
      }
      // The star glows softly and breathes.
      const halo = art.star.r * (dark ? 6.5 : 5);
      ctx.globalAlpha = fade * (0.55 + 0.2 * Math.sin(time * 1.7)) * (dark ? 1 : 0.75);
      ctx.drawImage(sprites[0], art.star.x - halo / 2, art.star.y - halo / 2, halo, halo);

      // Every few seconds the star flashes: a bright burst with long rays. When the bell rings it flares and fades with it.
      const cycle = (time - 1.6) % STAR_PERIOD;
      const flash = ringing
        ? Math.min(1, rung / 0.08) * Math.exp(-rung * 1.6)
        : cycle >= 0 && cycle < 1 ? Math.sin(cycle * Math.PI) ** 2 : 0;
      if (flash > 0.01) {
        const { x, y, r } = art.star;
        const sprite = dark ? sprites[0] : sprites[2];
        const burst = r * 9 * flash;
        ctx.globalAlpha = fade * flash * (dark ? 0.95 : 0.8);
        ctx.drawImage(sprite, x - burst / 2, y - burst / 2, burst, burst);
        // Rays: glows squashed into thin streaks, a long cross and a shorter diagonal one, turning slowly.
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(time * 0.25);
        for (const [turn, length] of [[0, 1], [Math.PI / 2, 1], [Math.PI / 4, 0.55], [-Math.PI / 4, 0.55]]) {
          const long = r * 16 * length * flash;
          const thin = r * 0.9;
          ctx.save();
          ctx.rotate(turn);
          ctx.drawImage(sprite, -long / 2, -thin / 2, long, thin);
          ctx.restore();
        }
        ctx.restore();
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.restore();
    },
  };
};

/**
 * December: lights across the top of the page and a tree in the hero. Both stay put (the page scrolls past
 * them). Snow falls the whole time, on every page. On a fresh visit the lights lower in and swing in a gust,
 * and the tree fades in. Its star flashes now and then, and clicking the tree rings a bell.
 */
export const createChristmas = ({ intro }: { intro: boolean }): Scene => ({
  items: [treeItem(intro), lightsItem(intro), groundItem("snow", intro), snowmanItem(intro)],
  // Lighter than January's flurry, since it never stops.
  fall: createSnow({ areaPerFlake: 9000, maxFlakes: 160, duration: Infinity }),
  steady: true,
});
