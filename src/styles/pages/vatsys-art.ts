import { css } from "../../build/css.ts";

/** VATSYS Plugins tile artwork: the vatSys app icon, large, with a soft cyan glow. */
export default css`
.vatsys-art { height: 240px; }
.vatsys-mark {
  width: min(170px, 44%); height: auto;
  filter: drop-shadow(0 18px 32px rgba(11, 152, 180, .22));
  transition: transform .6s var(--ease-out);
}
.vatsys-art:hover .vatsys-mark { transform: translateY(-4px) scale(1.03); }
[data-theme="dark"] .vatsys-mark { filter: drop-shadow(0 18px 36px rgba(63, 227, 247, .25)); }
`;
