import { makeCanvas, stamp, type Ctx } from '../draw';
import { INK } from '../palette';
import type { Surface } from '../ledges';
import type { Frame } from '../Stage';
import { box, clamp, ditheredSky, framed, glow, hills, lettering, lights, pine, rng, snowcap, snowfall, tinyParcel, window_ } from './kit';

export const SNOW_GROUND = '#dce7eb';
export type Door = 'post' | 'trade' | null;

/** Where things stand. Shared by the painter and the clickable signs laid over it. */
export function villageLayout(w: number, h: number) {
  const ground = h - (w < 260 ? 30 : 34);
  const c = Math.round(w / 2);
  // With little sky to spare, the buildings step apart to leave room for the title.
  const gap = w >= 300 && h < 245 ? clamp(c - 92, 34, 78) : clamp(Math.round((w - 164) / 6), 3, 34);
  return {
    ground, c,
    post: { x: c - gap - 74, y: ground - 66, w: 74, h: 66 },
    trade: { x: c + gap, y: ground - 64, w: 84, h: 64 },
  };
}

/** The tree shrinks on short screens so its star never hides behind the title. */
const treeHeight = (w: number, ground: number) => (w < 260 ? clamp(ground - 40, 60, 92) : clamp(ground - 118, 42, 84));

/** The skyline something falls onto: roofs, chimney, tree, and the snow in front of them. */
export function villageSurface(w: number, h: number): Surface {
  const { ground, c, post, trade } = villageLayout(w, h);
  const top = Array.from({ length: w }, () => ground), give = top.map(() => Math.min(16, h - ground - 8));
  const ledge = (from: number, to: number, y: (x: number) => number) => {
    for (let x = Math.max(0, from); x < Math.min(w, to); x++) if (y(x) < top[x]) { top[x] = y(x); give[x] = 1; }
  };
  const gable = post.x + 37, foot = ground + (w < 260 ? -6 : 5), th = treeHeight(w, ground);
  if (h > 80) ledge(c - Math.round(th * 0.28), c + Math.round(th * 0.28), (x) => Math.round(foot - th + Math.abs(x - c) * 3));
  ledge(gable - 38, gable + 38, (x) => ground - 62 + Math.max(0, Math.ceil((Math.abs(x - gable) - 3) / 1.16)));
  ledge(post.x + 52, post.x + 63, () => ground - 64);
  ledge(post.x - 6, post.x + 6, () => ground - 17);
  ledge(trade.x + 1, trade.x + 83, () => ground - 46);
  ledge(trade.x + 17, trade.x + 67, () => ground - 58);
  return { top, give };
}

function hut(ctx: Ctx, x: number, ground: number, w: number, h: number, wall: string, roof: string, lit: boolean, seed: number) {
  const r = rng(seed);
  box(ctx, x, ground - h, w, h, wall);
  const peak = Math.round(w * 0.42);
  for (let j = 0; j <= peak; j++) {
    const hw = Math.round((j / peak) * (w / 2 + 2));
    box(ctx, x + w / 2 - hw, ground - h - peak + j, hw * 2, 1, roof);
    box(ctx, x + w / 2 - hw, ground - h - peak + j, Math.min(hw, 3), 1, '#b9cad6');
  }
  for (let i = 3; i < w - 4; i += 6) if (lit || r() > 0.5) box(ctx, x + i, ground - h + 4, 2, 3, '#e6b872');
}

function postOffice(ctx: Ctx, x: number, ground: number, t: number, awake: boolean) {
  const bx = x + 6, bw = 62, bh = 34, by = ground - bh, cx = x + 37;
  // chimney and smoke
  framed(ctx, x + 53, ground - 62, 9, 18, INK.R);
  for (let j = 0; j < 4; j++) box(ctx, x + 54 + (j % 2) * 3, ground - 58 + j * 3, 3, 1, '#7c3740');
  box(ctx, x + 52, ground - 64, 11, 3, INK.k); box(ctx, x + 53, ground - 64, 9, 2, INK.w);
  for (let i = 0; i < 4; i++) {
    const a = ((t / 5 + i * 7) % 28) / 28;
    const s = 2 + Math.round(a * 3);
    if (a < 0.86) box(ctx, x + 55 + Math.sin(a * 6 + i) * 3 + a * 8, ground - 67 - a * 24, s, s, a < 0.45 ? '#9a94ab' : '#7d7d98');
  }
  // walls
  framed(ctx, bx, by, bw, bh + 1, INK.G);
  for (let j = 3; j < bh; j += 4) box(ctx, bx + 1, by + j, bw - 2, 1, '#325c48');
  box(ctx, bx + 1, by + 1, 3, bh - 1, INK.e); box(ctx, bx + bw - 4, by + 1, 3, bh - 1, INK.E);
  // gable
  const peak = 30;
  for (let j = 0; j < peak; j++) {
    const hw = 3 + Math.round(j * 1.16), y = by - peak + j + 2;
    box(ctx, cx - hw - 1, y - 1, hw * 2 + 2, 2, INK.k);
  }
  for (let j = 0; j < peak; j++) {
    const hw = 3 + Math.round(j * 1.16), y = by - peak + j + 2;
    box(ctx, cx - hw, y, hw * 2, 1, j % 4 === 3 ? '#325c48' : INK.G);
    const s = Math.min(hw, 6);
    box(ctx, cx - hw, y, s, 1, INK.w); box(ctx, cx + hw - s, y, s, 1, INK.W);
    if (hw > 8) { box(ctx, cx - hw + 6, y, 1, 1, INK.k); box(ctx, cx + hw - 7, y, 1, 1, INK.k); }
  }
  box(ctx, x - 1, by + 1, 9, 3, INK.k); box(ctx, x, by + 1, 7, 2, INK.w);
  box(ctx, x + 67, by + 1, 9, 3, INK.k); box(ctx, x + 68, by + 1, 7, 2, INK.W);
  // round attic window
  box(ctx, cx - 4, by - 17, 8, 10, INK.k); box(ctx, cx - 5, by - 16, 10, 8, INK.k);
  box(ctx, cx - 3, by - 16, 6, 8, INK.l); box(ctx, cx - 4, by - 15, 8, 6, INK.l);
  box(ctx, cx - 4, by - 10, 8, 1, INK.y); box(ctx, cx - 1, by - 16, 1, 8, INK.t); box(ctx, cx - 4, by - 13, 8, 1, INK.t);
  // sign
  framed(ctx, cx - 17, by - 3, 34, 11, INK.r); box(ctx, cx - 16, by - 2, 32, 1, INK.p);
  lettering(ctx, 'POST', cx, by, INK.e);
  // windows and door
  const lit = awake ? INK.l : INK.y;
  window_(ctx, bx + 7, by + 13, 11, 11, lit); window_(ctx, bx + bw - 18, by + 13, 11, 11, lit);
  framed(ctx, cx - 8, by + 11, 16, bh - 11, INK.E);
  if (awake) {
    box(ctx, cx - 6, by + 13, 12, bh - 13, INK.k); box(ctx, cx - 5, by + 14, 10, bh - 14, INK.l);
    ctx.save(); ctx.beginPath(); ctx.rect(cx - 5, by + 14, 10, bh - 14); ctx.clip();
    stamp(ctx, 'penguin', cx - 8, by + 18 - (t % 10 < 5 ? 1 : 0)); ctx.restore();
  } else {
    box(ctx, cx - 6, by + 13, 12, bh - 13, INK.k); box(ctx, cx - 5, by + 14, 10, bh - 14, INK.r);
    box(ctx, cx - 5, by + 14, 1, bh - 14, INK.p); box(ctx, cx + 4, by + 14, 1, bh - 14, INK.R);
    // wreath
    [[-2, 0], [-1, -1], [0, -1], [1, 0], [1, 1], [0, 2], [-1, 2], [-2, 1]].forEach(([i, j], k) => box(ctx, cx + i, by + 18 + j, 1, 1, k % 3 ? INK.g : INK.s));
    box(ctx, cx - 1, by + 21, 2, 1, INK.y); box(ctx, cx + 2, by + 24, 1, 2, INK.y);
  }
  lights(ctx, bx + 1, by + 9, cx - 9, by + 9, 1, t, 5); lights(ctx, cx + 9, by + 9, bx + bw - 2, by + 9, 1, t + 30, 5);
  // pillar box
  framed(ctx, x - 5, ground - 14, 10, 15, INK.r); box(ctx, x - 4, ground - 13, 1, 13, INK.p); box(ctx, x + 3, ground - 13, 1, 13, INK.R);
  box(ctx, x - 6, ground - 17, 12, 4, INK.k); box(ctx, x - 5, ground - 17, 10, 3, INK.w); box(ctx, x - 5, ground - 15, 10, 1, INK.W);
  box(ctx, x - 2, ground - 11, 5, 1, INK.k); box(ctx, x - 2, ground - 8, 4, 3, INK.e);
}

function tradingPost(ctx: Ctx, x: number, ground: number, t: number, awake: boolean) {
  const bx = x + 3, bw = 78, bh = 46, by = ground - bh, cx = x + 42;
  framed(ctx, bx, by, bw, bh + 1, INK.t);
  for (let i = 6; i < bw; i += 7) box(ctx, bx + i, by + 1, 1, bh - 1, INK.T);
  for (let i = 3; i < bw; i += 14) box(ctx, bx + i, by + 5 + (i % 5) * 7, 2, 1, INK.T);
  snowcap(ctx, bx - 2, by + 1, bw + 4, 12, 3);
  // raised sign
  framed(ctx, cx - 24, by - 12, 48, 14, INK.n); box(ctx, cx - 23, by - 11, 46, 1, INK.B);
  lettering(ctx, 'TRADES', cx, by - 7, INK.y);
  snowcap(ctx, cx - 25, by - 12, 50, 21, 2);
  // hatch
  const hx = bx + 10, hw = bw - 20, hy = by + 15, hh = 22;
  box(ctx, hx - 1, hy - 1, hw + 2, hh + 2, INK.k);
  box(ctx, hx, hy, hw, hh, '#8a6128'); glow(ctx, hx + hw / 2, hy + 10, 30, 16, INK.Y, awake ? 1.5 : 1.1);
  ctx.save(); ctx.beginPath(); ctx.rect(hx, hy, hw, hh); ctx.clip();
  glow(ctx, hx + hw / 2, hy + 9, 20, 11, INK.y, 1);
  box(ctx, hx, hy + 12, 14, 1, INK.T); box(ctx, hx + hw - 14, hy + 12, 14, 1, INK.T);
  tinyParcel(ctx, hx + 2, hy + 3, 1); tinyParcel(ctx, hx + hw - 12, hy + 3, 3);
  stamp(ctx, 'elephant', cx - 16, hy + 1 - (awake && t % 8 < 4 ? 1 : 0), { frame: t % 26 < 13 ? 0 : 1 });
  ctx.restore();
  // awning
  for (let i = 0; i < hw + 8; i++) {
    const s = Math.floor(i / 6) % 2, x0 = hx - 4 + i, deep = i % 6 === 0 || i % 6 === 5 ? 8 : 9;
    box(ctx, x0, by + 8, 1, deep + 1, INK.k);
    box(ctx, x0, by + 8, 1, deep, s ? INK.e : INK.r); box(ctx, x0, by + 8 + deep - 2, 1, 2, s ? INK.E : INK.R);
  }
  box(ctx, hx - 5, by + 7, hw + 10, 1, INK.k); box(ctx, hx - 5, by + 8, 1, 7, INK.k); box(ctx, hx + hw + 4, by + 8, 1, 7, INK.k);
  // counter
  framed(ctx, hx - 5, hy + hh, hw + 10, 10, INK.C); box(ctx, hx - 4, hy + hh + 1, hw + 8, 1, INK.c);
  for (let i = 8; i < hw + 8; i += 9) box(ctx, hx - 4 + i, hy + hh + 3, 1, 6, INK.t);
  // lanterns and stock
  for (const lx of [bx + 1, bx + bw - 9]) { box(ctx, lx + 3, by + 9, 1, 3, INK.k); framed(ctx, lx, by + 12, 8, 8, t % 40 < 3 ? INK.y : INK.l); box(ctx, lx + 3, by + 15, 2, 3, INK.o); }
  tinyParcel(ctx, x + 76, ground - 8, 0); tinyParcel(ctx, x + 72, ground - 1, 5);
}

const cache = new Map<string, HTMLCanvasElement>();
function backdrop(w: number, h: number) {
  const id = `${w}x${h}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const [cv, ctx] = makeCanvas(w, h);
  const { ground, c, post, trade } = villageLayout(w, h);
  ditheredSky(ctx, w, ground, ['#1f2b3d', '#2b3a50', '#3f4a66', '#66597b', '#9a6f82', '#d39a86', '#eccb92']);
  const r = rng(9);
  for (let i = 0; i < (w * h) / 420; i++) box(ctx, r() * w, r() ** 1.6 * ground * 0.6, 1, 1, i % 4 ? '#8fa0ba' : '#f6e3b0');
  // moon, when there is sky enough for one
  if (h > 130) {
  const mx = Math.round(w * (w < 260 ? 0.84 : 0.86)), my = Math.round(clamp(h * 0.17, 16, 40)), mr = w < 260 ? 9 : 13;
  for (let y = -mr; y <= mr; y++) for (let x = -mr; x <= mr; x++) {
    if (x * x + y * y < mr * mr) box(ctx, mx + x, my + y, 1, 1, x * 0.7 + y > mr * 0.45 ? '#e2c795' : '#f6e8c4');
  }
  [[-4, -3, 3], [3, 1, 2], [-1, 5, 2], [4, -5, 2]].forEach(([x, y, s]) => box(ctx, mx + x, my + y, s, s, '#e2c795'));
  }
  // hills, back to front
  hills(ctx, w, ground - 6, 44, 4, '#7b6a86', '#a88a98');
  hills(ctx, w, ground - 1, 34, 8, '#566079', '#8b93ab');
  for (let x = -4; x < w + 6; x += 5 + Math.floor(r() * 5)) pine(ctx, x, ground - 4 - r() * 8, 12 + r() * 12, { dark: '#3b4a60', mid: '#43546b', light: '#52657d' }, x + 50);
  // back street
  for (let x = -6, i = 0; x < w; x += 26 + Math.floor(r() * 16), i++) hut(ctx, x, ground, 18 + Math.floor(r() * 8), 13 + Math.floor(r() * 7), ['#46546d', '#4d4f69', '#3f566a'][i % 3], '#8494ad', true, i + 5);
  for (let x = 2; x < w + 6; x += 12 + Math.floor(r() * 14)) pine(ctx, x, ground + 1, 18 + r() * 14, { dark: '#1f3a38', mid: '#2b4c45', light: '#3b6156', snow: '#a9bfcc' }, x + 9);
  // snow ground
  box(ctx, 0, ground, w, h, SNOW_GROUND);
  for (let x = 0; x < w; x++) box(ctx, x, ground - 1 - Math.round(1 + Math.sin(x / 17) + Math.sin(x / 7) * 0.6), 1, 5, '#eef4f4');
  for (let i = 0; i < w / 5; i++) { const y = ground + 5 + r() * (h - ground - 7); box(ctx, r() * w, y, 2 + r() * 6, 1, i % 2 ? '#c9d8e1' : '#eef4f4'); }
  // lamplight on the snow, and trodden paths
  glow(ctx, post.x + 37, ground + 5, 30, 8, '#f3dcab', 0.95);
  glow(ctx, trade.x + 42, ground + 5, 40, 8, '#f3dcab', 0.95);
  for (let y = 0; y < h - ground; y++) {
    const hw = 5 + y * 0.5;
    for (const cx of [post.x + 37, trade.x + 42]) for (let k = -hw; k < hw; k++) if (bayer2(cx + k, ground + y)) box(ctx, cx + k, ground + y, 1, 1, '#c6d5de');
  }
  // the town tree
  const th = treeHeight(w, ground);
  if (h > 80) pine(ctx, c, ground + (w < 260 ? -6 : 5), th, { dark: '#1d3d32', mid: '#2f5a47', light: '#477a5e', snow: '#f7f8f4', line: INK.k }, 21);
  cache.set(id, cv);
  if (cache.size > 6) cache.delete(cache.keys().next().value!);
  return cv;
}
const bayer2 = (x: number, y: number) => ((Math.round(x) + Math.round(y) * 2) & 3) === 0;

export function paintVillage(ctx: Ctx, { w, h, t, snow }: Frame, awake: Door = null) {
  const { ground, c, post, trade } = villageLayout(w, h);
  ctx.drawImage(backdrop(w, h), 0, 0);
  // a few stars twinkle
  const r = rng(31);
  for (let i = 0; i < 9; i++) { const x = r() * w, y = r() * ground * 0.38, on = (Math.floor(t / 7) + i * 3) % 11; if (on < 2) { box(ctx, x - 1, y, 3, 1, '#f6e3b0'); box(ctx, x, y - 1, 1, 3, '#f6e3b0'); } }
  // tree lights
  const small = w < 260, th = treeHeight(w, ground), foot = ground + (small ? -6 : 5);
  if (h > 80) {
    const q = rng(12);
    for (let i = 0; i < 38; i++) {
      const u = 0.14 + Math.sqrt(q()) * 0.76, half = th * 0.33 * u * 0.72, x = c + (q() * 2 - 1) * half, y = foot - th + u * th * 0.88;
      const rest = (i * 5 + Math.floor(t / 9)) % 6 === 0;
      box(ctx, x, y, 2, 2, rest ? '#1d3d32' : [INK.y, INK.p, INK.l, INK.b, INK.o][i % 5]);
    }
    stamp(ctx, 'star', c - 6, foot - th - 7);
  }
  postOffice(ctx, post.x, ground, t, awake === 'post');
  tradingPost(ctx, trade.x, ground, t, awake === 'trade');
  if (!small) lights(ctx, post.x + 74, ground - 33, trade.x + 3, ground - 40, 8, t, 6);
  // neighbours going about their evening
  const walk = (who: 'fox' | 'bear' | 'snowman' | 'robin' | 'cat', y: number, from: number, to: number, period: number, off: number, scarf: 'butter' | 'evergreen' | 'plum' | 'midnight', wrap?: number) => {
    const p = ((t + off) % (period * 2)) / period, back = p > 1, u = back ? 2 - p : p;
    const x = from + (to - from) * u, hop = Math.floor(t / 3) % 2;
    box(ctx, x + 3, y + 15, 10, 1, '#b4c6d2');
    stamp(ctx, who, x, y - hop, { scarf, flip: back });
    if (wrap !== undefined) tinyParcel(ctx, x + (back ? -4 : 11), y + 5 - hop, wrap);
  };
  const near = ground + (small ? 8 : 12);
  walk('fox', near, c - (small ? 70 : 110), c - 14, 260, 0, 'midnight', 2);
  walk('bear', near + 3, c + 12, c + (small ? 74 : 124), 330, 90, 'butter', 1);
  if (w > 300) { walk('cat', near - 2, 6, post.x - 26, 420, 200, 'plum'); stamp(ctx, 'snowman', trade.x + 98, ground - 9, { scarf: 'evergreen', frame: t % 30 < 15 ? 0 : 1 }); }
  if (snow) snowfall(ctx, w, h, t, small ? 0.7 : 1);
}
