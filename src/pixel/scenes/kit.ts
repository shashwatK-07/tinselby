import { INK } from '../palette';
import { bow, presentBox, presentLid, type Ctx } from '../draw';

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Seeded randomness, so a scene looks the same on every visit. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function box(ctx: Ctx, x: number, y: number, w: number, h: number, c: string) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Filled box with a one-pixel outline. */
export function framed(ctx: Ctx, x: number, y: number, w: number, h: number, fill: string, line: string = INK.k) {
  box(ctx, x, y, w, h, line);
  box(ctx, x + 1, y + 1, w - 2, h - 2, fill);
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

/** Flat bands of colour joined by ordered dithering, the way a 16-colour console did it. */
export function ditheredSky(ctx: Ctx, w: number, h: number, stops: string[]) {
  for (let y = 0; y < h; y++) {
    const t = (y / Math.max(1, h - 1)) * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(t));
    const f = clamp((t - i - 0.28) / 0.44, 0, 1);
    if (f === 0 || f === 1) { box(ctx, 0, y, w, 1, stops[i + f]); continue; }
    for (let x = 0; x < w; x++) box(ctx, x, y, 1, 1, f > bayer(x, y) ? stops[i + 1] : stops[i]);
  }
}

/** Soft pool of light: denser dither toward the middle. */
export function glow(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, c: string, strength = 0.7) {
  ctx.fillStyle = c;
  for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
    const d = Math.sqrt((x / rx) ** 2 + (y / ry) ** 2);
    if (d < 1 && (1 - d) * strength > bayer(Math.round(cx + x), Math.round(cy + y))) {
      ctx.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
    }
  }
}

export function hills(ctx: Ctx, w: number, base: number, amp: number, seed: number, c: string, cap?: string) {
  const r = rng(seed);
  const [a, b, d] = [r() * 6, r() * 6, r() * 6];
  for (let x = 0; x < w; x++) {
    const y = Math.round(base - amp * (0.5 + 0.28 * Math.sin(x / 31 + a) + 0.16 * Math.sin(x / 13 + b) + 0.06 * Math.sin(x / 5 + d)));
    box(ctx, x, y, 1, 400, c);
    if (cap) box(ctx, x, y, 1, 2 + ((x * 7) % 3), cap);
  }
}

export type PineInk = { dark: string; mid: string; light: string; snow?: string; line?: string };

/** Layered fir tree of any size. */
export function pine(ctx: Ctx, cx: number, ground: number, height: number, ink: PineInk, seed = 1) {
  const r = rng(seed);
  const trunk = Math.max(2, Math.round(height * 0.1));
  const tiers = clamp(Math.round(height / 11), 2, 6);
  const top = ground - height;
  const body = height - trunk;
  const half = Math.round(height * 0.33);
  const tw = Math.max(2, Math.round(height * 0.09));
  if (ink.line) box(ctx, cx - tw / 2 - 1, ground - trunk, tw + 2, trunk, ink.line);
  box(ctx, cx - tw / 2, ground - trunk, tw, trunk, INK.T);
  const spans: [number, number, number, boolean][] = [];
  for (let y = 0; y < body; y++) {
    const p = (y / body) * tiers;
    const tier = Math.floor(p), f = p - tier;
    const outer = ((tier + 1) / tiers) * half, inner = (tier / tiers) * half * 0.62;
    const hw = Math.max(1, Math.round(inner + (outer - inner) * f + (r() - 0.5) * (height > 30 ? 1.6 : 0.8)));
    spans.push([cx - hw, top + y, hw * 2, f > 1 - (tiers / body) * 1.4]);
  }
  if (ink.line) spans.forEach(([x, y, w]) => { box(ctx, x - 1, y, w + 2, 1, ink.line!); box(ctx, x, y - 1, w, 3, ink.line!); });
  spans.forEach(([x, y, w, foot], i) => {
    for (let k = 0; k < w; k++) {
      const u = k / w;
      const n = bayer(x + k, y);
      const c = foot ? ink.dark : u < 0.3 && n > 0.35 ? ink.light : u > 0.66 || (u > 0.5 && n > 0.5) ? ink.dark : ink.mid;
      box(ctx, x + k, y, 1, 1, c);
    }
    const next = spans[i + 1];
    if (ink.snow && next && next[2] < w - 2) {
      const s = Math.max(1, Math.round(w * 0.16));
      box(ctx, x, y - 1, s, 1, ink.snow); box(ctx, x + 1, y - 2, Math.max(1, s - 1), 1, ink.snow);
      box(ctx, x + w - s, y - 1, s, 1, ink.snow);
    }
  });
}

/** Uneven snow lying on a ledge. */
export function snowcap(ctx: Ctx, x: number, y: number, w: number, seed = 3, depth = 3) {
  const r = rng(seed);
  box(ctx, x - 1, y - depth - 1, w + 2, depth + 1, INK.k);
  let drip = 0;
  for (let i = 0; i < w; i++) {
    if (i % 3 === 0) drip = Math.floor(r() * 3);
    box(ctx, x + i, y, 1, drip + 1, INK.k);
    box(ctx, x + i, y - depth, 1, depth + drip, i % 5 === 4 && drip ? INK.W : INK.w);
  }
  box(ctx, x, y - 1, w, 1, INK.W);
}

export function window_(ctx: Ctx, x: number, y: number, w: number, h: number, lit: string, bars = true) {
  framed(ctx, x - 1, y - 1, w + 2, h + 2, INK.e);
  box(ctx, x, y, w, h, INK.k);
  box(ctx, x + 1, y + 1, w - 2, h - 2, lit);
  box(ctx, x + 1, y + h - 1 - Math.ceil(h / 4), w - 2, Math.ceil(h / 4), INK.y);
  if (bars) {
    box(ctx, x + Math.floor(w / 2) - (w % 2 ? 0 : 1), y, w % 2 ? 1 : 2, h, INK.t);
    box(ctx, x, y + Math.floor(h / 2) - 1, w, 1, INK.t);
  }
  box(ctx, x - 2, y + h + 1, w + 4, 2, INK.w);
  box(ctx, x - 2, y + h + 2, w + 4, 1, INK.W);
}

export function brazier(ctx: Ctx, x: number, y: number, t: number) {
  // Three hand-placed flame frames.
  const frames = [
    ['...y....', '..yly...', '.yolly..', '.yollyo.', 'oolwlooo', 'rollwlor'],
    ['....y...', '..y.ly..', '..yllo..', '.oylloy.', 'yollwloo', 'rolwllor'],
    ['..y.....', '..ly.y..', '.yllyo..', '.oyllyo.', 'oolwllyo', 'rollwlor'],
  ];
  frames[Math.floor(t / 2) % 3].forEach((row, j) => [...row].forEach((c, i) => {
    if (c !== '.') box(ctx, x + i, y + j, 1, 1, INK[c as 'y']);
  }));
}

const FONT: Record<string, string> = {
  A: '.##.|#..#|####|#..#|#..#', E: '####|#...|###.|#...|####', F: '####|#...|###.|#...|#...',
  G: '.###|#...|#.##|#..#|.###', I: '###|.#.|.#.|.#.|###', L: '#...|#...|#...|#...|####',
  O: '.##.|#..#|#..#|#..#|.##.', P: '###.|#..#|###.|#...|#...', R: '###.|#..#|###.|#.#.|#..#',
  S: '.###|#...|.##.|...#|###.', T: '###|.#.|.#.|.#.|.#.', W: '#...#|#...#|#.#.#|##.##|#...#',
  D: '###.|#..#|#..#|#..#|###.',
};
export function lettering(ctx: Ctx, text: string, cx: number, y: number, c: string) {
  const glyphs = [...text].map((ch) => (FONT[ch] ?? '..').split('|'));
  const w = glyphs.reduce((n, g) => n + g[0].length + 1, -1);
  let x = Math.round(cx - w / 2);
  for (const g of glyphs) {
    g.forEach((row, j) => [...row].forEach((v, i) => v === '#' && box(ctx, x + i, y + j, 1, 1, c)));
    x += g[0].length + 1;
  }
}

const BULBS = [INK.y, INK.p, INK.s, INK.b, INK.o];
/** String of lights hanging between two points. A few bulbs are resting at any moment. */
export function lights(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, sag: number, t: number, step = 6, wire: string = INK.k) {
  const n = Math.max(1, Math.round(x1 - x0));
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const y = Math.round(y0 + (y1 - y0) * u + sag * 4 * u * (1 - u));
    box(ctx, x0 + i, y, 1, 1, wire);
    if (i % step === Math.floor(step / 2)) {
      const k = Math.floor(i / step);
      const rest = (k * 5 + Math.floor(t / 9)) % 7 === 0;
      box(ctx, x0 + i - (rest ? 0 : 1), y + 1, rest ? 1 : 2, 2, rest ? INK.X : BULBS[k % BULBS.length]);
    }
  }
}

export function tinyParcel(ctx: Ctx, x: number, y: number, wrap: number, w = 9, h = 6) {
  x = Math.round(x); y = Math.round(y);
  presentBox(ctx, x + 1, y + 3, w - 2, h, wrap);
  presentLid(ctx, x, y, w, 4, wrap);
  bow(ctx, x + w / 2, y + 1, wrap);
}

export function snowfall(ctx: Ctx, w: number, h: number, t: number, density = 1, c: string = INK.w) {
  const n = Math.round((w * h) / 900 * density);
  const r = rng(77);
  for (let i = 0; i < n; i++) {
    const speed = 0.35 + r() * 0.6, x0 = r() * w, y0 = r() * h, sway = r() * 6;
    const y = (y0 + t * speed) % h;
    const x = (x0 + Math.sin(t / 22 + sway) * 4 + t * 0.08 + w) % w;
    const big = i % 9 === 0;
    box(ctx, x, y, big ? 2 : 1, big ? 2 : 1, c);
  }
}
