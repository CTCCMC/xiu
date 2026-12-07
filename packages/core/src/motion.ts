/**
 * Xiu true motion: everything travels, nothing jumps. Pure rules shared by the
 * web kit (apps/web/src/components/motion) and the phone kit (apps/mobile/src/ui/motion.tsx).
 * Adapted from the HandCapture motion system (True motion v5, colour motion, ring primitive)
 * and tuned to Xiu's ink-and-paper palette.
 *
 *   1. A value travels through every value between where it is and where it goes.
 *   2. Interrupted, it carries on from where it IS (tweens restart from the value on screen).
 *   3. Springs only where a thing LANDS (a row taking its place, a tab pill, a card).
 *      Data (a number, a bar, a ring) eases and never bounces: an overshoot is a wrong value.
 *   4. A number turns like a meter and is read off the SAME driver as its bar or ring.
 *   5. Colour travels with the value: pale gold while filling, gold growing, jade when done,
 *      seal red only for wrong, flame only for the streak. Hover steps one rung deeper.
 *   6. A picture moves once when it is seen, never on mount; only live things keep moving.
 *   7. Reduce Motion: every value at its end at once.
 */

export type Ease = 'out' | 'inOut' | 'in' | 'linear';

export const EASE: Record<Ease, (x: number) => number> = {
  out: (x) => 1 - Math.pow(1 - x, 4),
  inOut: (x) => (x < 0.5 ? 8 * x ** 4 : 1 - Math.pow(-2 * x + 2, 4) / 2),
  in: (x) => x * x * x,
  linear: (x) => x,
};

/** Cubic-bezier twins of EASE for engines that want a curve (CSS, Reanimated). */
export const EASE_BEZIER: Record<Ease, [number, number, number, number]> = {
  out: [0.25, 1, 0.5, 1],
  inOut: [0.76, 0, 0.24, 1],
  in: [0.32, 0, 0.67, 0],
  linear: [0, 0, 1, 1],
};

/** One speed table, so every page moves at one speed (ms). */
export const MOTION_MS = {
  /** what a hand does answers within this */
  micro: 140,
  /** a row, a fold, a popover */
  ui: 220,
  /** a number rolling to its value */
  number: 1100,
  /** a bar or ring filling to its value */
  fill: 1200,
  /** a ring arriving when seen */
  ring: 1500,
  /** a refill dip, and its way back */
  dip: 350,
  back: 900,
  /** a colour stepping a rung */
  colour: 500,
  /** a thing flying away */
  leave: 420,
  /** how long a pointer rests before a chart answers */
  rest: 90,
  /** a beat after being seen, so the block's rise lands first */
  seenDelay: 220,
} as const;

/** A refill dips to this share of the value, never to 0 (a breath, not a drop). */
export const REFILL_LOW = 1 / 3;

export type SpringPreset = { k: number; c: number };
export const SPRING = {
  /** a row taking its new place */
  land: { k: 180, c: 22 },
  /** a pill or thumb snapping to its option */
  snap: { k: 300, c: 24 },
  /** a card or tile opening */
  open: { k: 170, c: 20 },
} as const satisfies Record<string, SpringPreset>;

/** Where a tween is `t` ms after it started (clamped). */
export function tweenAt(from: number, to: number, t: number, ms: number, ease: Ease = 'out'): number {
  if (ms <= 0 || t >= ms) return to;
  if (t <= 0) return from;
  return from + (to - from) * EASE[ease](t / ms);
}

/** One semi-implicit Euler step of a damped spring toward `to` (dt in seconds). */
export function springStep(x: number, v: number, to: number, s: SpringPreset, dt: number): { x: number; v: number } {
  const nv = v + (-s.k * (x - to) - s.c * v) * dt;
  return { x: x + nv * dt, v: nv };
}

export function springSettled(x: number, v: number, to: number, eps = 0.01): boolean {
  return Math.abs(x - to) < eps && Math.abs(v) < eps * 5;
}

/** A spring as a CSS `linear()` easing sampled from the same physics. */
export function springCss(s: SpringPreset, samples = 30): { easing: string; ms: number } {
  const pts: number[] = [];
  let x = 0, v = 0, t = 0;
  const dt = 1 / 120;
  while (t < 3) {
    pts.push(x);
    ({ x, v } = springStep(x, v, 1, s, dt));
    t += dt;
    if (t > 0.2 && springSettled(x, v, 1, 0.002)) break;
  }
  pts.push(1);
  const step = Math.max(1, Math.floor(pts.length / samples));
  const out: string[] = [];
  for (let i = 0; i < pts.length; i += step) out.push(String(+pts[i].toFixed(3)));
  if (out[out.length - 1] !== '1') out.push('1');
  return { easing: `linear(${out.join(', ')})`, ms: Math.round(pts.length * dt * 1000) };
}

/* ---------------- the meter: numbers turn digit by digit ---------------- */

/**
 * The face each digit shows for a value on its way (`scaled` = value in units of its last
 * decimal). Index 0 is the rightmost digit. A face is fractional (3.4 = 40% from 3 to 4;
 * 9.5 = half way from 9 round to 0). A digit turns only while every digit to its right passes 9.
 */
export function meterFaces(scaled: number, digits: number): number[] {
  const v = Math.max(0, scaled);
  const out: number[] = [];
  for (let p = 0; p < digits; p++) {
    const unit = 10 ** p;
    const base = Math.floor(v / unit) % 10;
    const rest = v - Math.floor(v / unit) * unit;
    const turning = p === 0 ? rest : Math.max(0, rest - (unit - 1));
    out.push(base + Math.min(1, turning));
  }
  return out;
}

export function meterDigits(scaled: number): number {
  const v = Math.floor(Math.abs(scaled));
  return v < 10 ? 1 : Math.floor(Math.log10(v)) + 1;
}

const NUM = /^(\D*?)(-?\d{1,3}(?:[,.\s]\d{3})*(?:[.,]\d+)?|-?\d+(?:[.,]\d+)?)(\D*)$/;
export type Countable = { pre: string; n: number; post: string; decimals: number; group: string; dec: string };

/** Read a formatted number back into its parts ("12.500 ₫", "1,316.8 h", "27,2 h"). Null if not one number. */
export function parseCountable(text: string): Countable | null {
  const m = NUM.exec(text);
  if (!m) return null;
  const raw = m[2];
  const last = /[.,](\d{1,2})$/.exec(raw);
  const used = /[,.\s](?=\d{3})/.exec(raw)?.[0] ?? null;
  const dec = last ? raw[raw.length - last[1].length - 1] : used === ',' ? '.' : ',';
  const group = used ?? (dec === '.' ? ',' : '.');
  const decimals = last ? last[1].length : 0;
  const digits = last ? raw.slice(0, raw.length - last[1].length - 1) : raw;
  const n = Number(`${digits.replace(/[,.\s]/g, '')}${last ? `.${last[1]}` : ''}`);
  if (!Number.isFinite(n)) return null;
  return { pre: m[1], n, post: m[3], decimals, group: /[,.\s]\d{3}/.test(digits) ? group : '', dec };
}

export function formatCountable(p: Countable, n: number): string {
  const [i, f] = Math.abs(n).toFixed(p.decimals).split('.');
  const grouped = p.group ? i.replace(/\B(?=(\d{3})+(?!\d))/g, p.group) : i;
  return `${p.pre}${n < 0 ? '-' : ''}${grouped}${f ? `${p.dec}${f}` : ''}${p.post}`;
}

/* ---------------- colour in motion (OKLCH ladder) ---------------- */

export const HUE = {
  paleGold: '#f4e2b4',
  gold: '#e7b651',
  goldDeep: '#c9952f',
  jade: '#0f766e',
  jadeDeep: '#0b5c55',
  jadeSoft: '#dcefeb',
  seal: '#b8321f',
  flame: '#e0533b',
  ink: '#1f1a16',
  track: '#efe7da',
} as const;

type Oklch = { l: number; c: number; h: number };

const toLin = (u: number) => (u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4);
const fromLin = (u: number) => (u <= 0.0031308 ? 12.92 * u : 1.055 * u ** (1 / 2.4) - 0.055);

export function hexToOklch(hex: string): Oklch {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((x) => x + x).join('') : h;
  const [r, g, b] = [0, 2, 4].map((i) => toLin(parseInt(full.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: L, c: Math.hypot(A, B), h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 };
}

export function oklchToHex({ l, c, h }: Oklch): string {
  const A = c * Math.cos((h * Math.PI) / 180);
  const B = c * Math.sin((h * Math.PI) / 180);
  const l_ = (l + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m_ = (l - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s_ = (l - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const rgb = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
  return '#' + rgb.map((u) => Math.round(Math.max(0, Math.min(1, fromLin(u))) * 255).toString(16).padStart(2, '0')).join('');
}

/** Mix two colours in OKLCH (shortest hue path). */
export function mixColour(a: string, b: string, t: number): string {
  const k = Math.max(0, Math.min(1, t));
  const x = hexToOklch(a), y = hexToOklch(b);
  let dh = y.h - x.h;
  if (dh > 180) dh -= 360;
  if (dh < -180) dh += 360;
  // A near-grey has no real hue: take the other one's.
  const h = x.c < 0.02 ? y.h : y.c < 0.02 ? x.h : x.h + dh * k;
  return oklchToHex({ l: x.l + (y.l - x.l) * k, c: x.c + (y.c - x.c) * k, h: (h + 360) % 360 });
}

/** How far one rung moves lightness on the ladder. */
export const RUNG = 0.06;

/** Step a colour `n` rungs deeper (n < 0 lighter) on its own hue. Seal red and ink stay themselves. */
export function rung(hex: string, n = 1): string {
  const low = hex.toLowerCase();
  if (low === HUE.seal || low === HUE.ink) return hex;
  const o = hexToOklch(hex);
  return oklchToHex({ ...o, l: Math.max(0.15, Math.min(0.97, o.l - RUNG * n)) });
}

/**
 * The colour of a value on its way to a goal (0..1): pale gold while it fills, gold as it grows,
 * jade the moment it closes. Read every frame, so the colour travels with the value.
 */
export function valueColour(v: number): string {
  const x = Math.max(0, Math.min(1, v));
  if (x < 0.85) return mixColour(HUE.paleGold, HUE.gold, x / 0.85);
  if (x < 0.999) return mixColour(HUE.gold, HUE.jade, (x - 0.85) / 0.15);
  return HUE.jade;
}

/** A ring set wears one hue per ring: new characters (gold), reviews (flame), the goal (jade). */
export const RING_HUES = [HUE.gold, HUE.flame, HUE.jade] as const;

/** Ring `i` of a set at `share`: a dim tint of its hue while low, the full hue at the goal. */
export function ringColour(i: number, share: number): string {
  const hue = RING_HUES[i % RING_HUES.length];
  return mixColour(mixColour(hue, '#fffdf8', 0.55), hue, Math.max(0, Math.min(1, share)));
}

export function ringTrack(i: number): string {
  return mixColour(RING_HUES[i % RING_HUES.length], '#fffdf8', 0.85);
}

/** The countdown's colour: jade with time to spare, gold half way, seal in the last fifth. */
export function clockColour(left: number): string {
  const x = Math.max(0, Math.min(1, left));
  if (x > 0.5) return mixColour(HUE.gold, HUE.jade, (x - 0.5) / 0.5);
  if (x > 0.2) return mixColour(HUE.seal, HUE.gold, (x - 0.2) / 0.3);
  return HUE.seal;
}

/** A character's state as a colour: new (paper), learning (gold by stability), known (jade). */
export function masteryColour(state: 'new' | 'learning' | 'known' | 'today', strength = 0.5): string {
  if (state === 'known') return HUE.jade;
  if (state === 'today') return HUE.flame;
  if (state === 'learning') return mixColour(HUE.paleGold, HUE.gold, strength);
  return HUE.track;
}

/* ---------------- rings ---------------- */

/** An SVG ring's dash at share `v` of radius `r`, never a 0-length gap. */
export function ringDash(v: number, r: number): string {
  const c = 2 * Math.PI * r;
  return `${(Math.max(0.001, Math.min(1, v)) * c).toFixed(2)} ${c.toFixed(2)}`;
}

/** The share of the goal drawn right now: a ring's number is value x this. */
export function drawnShare(v: number, share: number): number {
  if (!Number.isFinite(share) || share <= 0) return v > 0 ? 1 : 0;
  return Math.max(0, Math.min(1, v / share));
}

/* ---------------- lists ---------------- */

/** How far a row must glide from where it was to where it is (null when it did not move). */
export function flipDelta(was: { x: number; y: number }, now: { x: number; y: number }): { dx: number; dy: number } | null {
  const dx = was.x - now.x, dy = was.y - now.y;
  return Math.abs(dx) < 1 && Math.abs(dy) < 1 ? null : { dx, dy };
}
