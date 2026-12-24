import { makeCanvas, parcel, stamp, type Ctx } from '../draw';
import { INK, type Scarf } from '../palette';
import type { VillagerName } from '../sprites';
import type { Frame } from '../Stage';
import { box, brazier, ditheredSky, framed, glow, lights, pine, rng, snowfall, tinyParcel } from './kit';

export type Guest = { villager: VillagerName; scarf: Scarf; hop?: boolean };

/** Even spacing for a crowd, in two loose rows once the room fills up. */
function crowd(ctx: Ctx, guests: Guest[], w: number, h: number, t: number, still = 0) {
  const n = guests.length;
  if (!n) return;
  const rows = n * 19 > w - 16 ? 2 : 1;
  const per = Math.ceil(n / rows);
  const step = Math.min(26, (w - 14) / per);
  for (let row = rows - 1; row >= 0; row--) {
    const line = guests.slice(row * per, (row + 1) * per);
    const x0 = Math.round((w - step * line.length) / 2 + (row ? step / 2 : 0) + (step - 16) / 2);
    line.forEach((g, i) => {
      const k = row * per + i;
      const hop = g.hop ? Math.max(0, Math.round(Math.sin(t / 2) * 3)) : (Math.floor(t / 2) + k * 41) % 130 < 2 ? 2 : 0;
      const x = x0 + i * step, y = h - 21 - row * 10 + (k % 3) - still;
      box(ctx, x + 2, y + 15, 12, 2, 'rgba(27,25,35,.28)');
      stamp(ctx, g.villager, x, y - hop, { scarf: g.scarf, frame: (t + k * 7) % 24 < 12 ? 0 : 1 });
    });
  }
}

function garland(ctx: Ctx, w: number, y: number, t: number) {
  for (let x = 0; x < w; x++) {
    const d = Math.round(Math.sin(((x % 40) / 40) * Math.PI) * 5);
    box(ctx, x, y + d, 1, 4, x % 3 ? '#2f5a47' : '#477a5e'); box(ctx, x, y + d + 4, 1, 1, '#16302a');
    if (x % 8 === 4) { const rest = (x * 3 + Math.floor(t / 9)) % 7 === 0; box(ctx, x, y + d + 2, 2, 2, rest ? INK.X : [INK.y, INK.p, INK.b, INK.o][(x >> 3) % 4]); }
    if (x % 40 === 0) { box(ctx, x - 2, y - 1, 5, 4, INK.r); box(ctx, x - 1, y + 3, 1, 4, INK.R); box(ctx, x + 1, y + 3, 1, 3, INK.R); }
  }
}

function floorboards(ctx: Ctx, w: number, y: number, h: number, a: string, b: string, line: string) {
  box(ctx, 0, y, w, h, a);
  const r = rng(4);
  for (let j = 0, k = 0; j < h; j += 5, k++) {
    box(ctx, 0, y + j, w, 1, line);
    for (let x = (k % 2) * 17; x < w; x += 34) { box(ctx, x, y + j, 1, 5, line); if (r() > 0.5) box(ctx, x + 6, y + j + 2, 9, 1, b); }
  }
}

function nightWindow(ctx: Ctx, x: number, y: number, w: number, h: number, t: number, snow: boolean) {
  framed(ctx, x - 3, y - 3, w + 6, h + 6, INK.C); box(ctx, x - 1, y - 1, w + 2, h + 2, INK.k);
  const [cv, c] = pane(w, h);
  ctx.drawImage(cv, x, y); void c;
  if (snow) { ctx.save(); ctx.translate(x, y); snowfall(ctx, w, h, t, 7); ctx.restore(); }
  box(ctx, x + w / 2 - 1, y, 2, h, INK.C); box(ctx, x, y + h / 2 - 1, w, 2, INK.C);
  box(ctx, x - 5, y + h + 3, w + 10, 3, INK.k); box(ctx, x - 4, y + h + 3, w + 8, 2, INK.c);
}
let paneCache: [HTMLCanvasElement, Ctx] | undefined;
function pane(w: number, h: number) {
  if (paneCache && paneCache[0].width === w) return paneCache;
  const [cv, c] = makeCanvas(w, h);
  ditheredSky(c, w, h, ['#263547', '#3f4a66', '#66597b', '#9a6f82']);
  pine(c, 5, h, 16, { dark: '#1f3a38', mid: '#2b4c45', light: '#3b6156', snow: '#a9bfcc' }, 3);
  pine(c, w - 6, h, 21, { dark: '#1f3a38', mid: '#2b4c45', light: '#3b6156', snow: '#a9bfcc' }, 5);
  box(c, 0, h - 3, w, 3, '#dce7eb');
  return (paneCache = [cv, c]);
}

function hearth(ctx: Ctx, x: number, floor: number, t: number) {
  const y = floor - 40;
  framed(ctx, x, y + 6, 40, 35, INK.R);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 6; i++) { const bx = x + 1 + i * 7 - (j % 2) * 3; if (bx > x && bx + 6 < x + 40) box(ctx, bx, y + 8 + j * 4, 6, 3, (i + j) % 4 ? '#a8505a' : INK.r); }
  framed(ctx, x - 3, y + 2, 46, 6, INK.C); box(ctx, x - 2, y + 3, 44, 1, INK.c);
  framed(ctx, x + 9, y + 18, 22, 23, '#2b1f24');
  glow(ctx, x + 20, floor - 6, 11, 11, '#8a4a34', 1.1);
  box(ctx, x + 13, floor - 4, 14, 3, INK.T); box(ctx, x + 14, floor - 4, 5, 1, INK.t);
  brazier(ctx, x + 16, floor - 12, t); brazier(ctx, x + 12, floor - 10, t + 3);
  // stockings and mantel things
  [[4, INK.r], [32, INK.G]].forEach(([dx, c], i) => { const sx = x + (dx as number); box(ctx, sx - 1, y + 8, 7, 9, INK.k); box(ctx, sx, y + 8, 5, 2, INK.w); box(ctx, sx, y + 10, 5, 4, c as string); box(ctx, sx - (i ? 2 : 0), y + 14, 7, 2, c as string); });
  tinyParcel(ctx, x + 4, y - 7, 2); box(ctx, x + 28, y - 4, 3, 6, INK.e); box(ctx, x + 29, y - 6 - (t % 6 < 3 ? 0 : 1), 1, 2, INK.y);
}

function cubbies(ctx: Ctx, x: number, floor: number, cols: number) {
  const w = cols * 13 + 3, y = floor - 45;
  framed(ctx, x, y, w, 46, INK.t); box(ctx, x + 1, y + 1, w - 2, 1, INK.C);
  const r = rng(6);
  for (let j = 0; j < 3; j++) for (let i = 0; i < cols; i++) {
    const cx = x + 2 + i * 13, cy = y + 3 + j * 14;
    box(ctx, cx, cy, 12, 12, INK.T); box(ctx, cx, cy, 12, 2, '#3a2a25');
    const v = r();
    if (v < 0.45) { box(ctx, cx + 1, cy + 6, 9, 6, INK.k); box(ctx, cx + 2, cy + 6, 7, 5, INK.e); box(ctx, cx + 5, cy + 8, 2, 2, INK.r); }
    else if (v < 0.86) tinyParcel(ctx, cx + 1, cy + 3, Math.floor(r() * 8), 10, 6);
  }
}

export function paintPostOffice(ctx: Ctx, { w, h, t, snow }: Frame, guests: Guest[]) {
  const floor = h - 24;
  box(ctx, 0, 0, w, floor, '#244c3c');
  for (let x = 6; x < w; x += 12) { box(ctx, x, 0, 1, floor, '#1f4335'); for (let y = 12 + (x % 24 ? 0 : 7); y < floor - 18; y += 14) { box(ctx, x + 5, y, 3, 1, '#315f4b'); box(ctx, x + 6, y - 1, 1, 3, '#315f4b'); } }
  box(ctx, 0, floor - 17, w, 17, '#1a382d'); box(ctx, 0, floor - 17, w, 2, INK.C); box(ctx, 0, floor - 15, w, 1, INK.k);
  for (let x = 2; x < w; x += 20) { box(ctx, x, floor - 12, 16, 9, '#16302a'); box(ctx, x + 1, floor - 11, 15, 8, '#214638'); }
  floorboards(ctx, w, floor, h - floor, '#6d5043', '#7e5e4f', '#54403a');
  const wide = w > 260;
  cubbies(ctx, wide ? 14 : -10, floor, wide ? 5 : 3);
  if (wide) nightWindow(ctx, Math.round(w * 0.33), floor - 43, 28, 24, t, snow);
  // counter and the postmaster
  const cx = Math.round(w * (wide ? 0.6 : 0.5));
  stamp(ctx, 'postmaster', cx - 12, floor - 33, { frame: t % 30 < 15 ? 0 : 1 });
  framed(ctx, cx - 27, floor - 14, 54, 16, INK.t); box(ctx, cx - 29, floor - 16, 58, 3, INK.k); box(ctx, cx - 28, floor - 16, 56, 2, INK.c);
  for (let i = 0; i < 4; i++) { box(ctx, cx - 24 + i * 13, floor - 10, 9, 9, INK.T); box(ctx, cx - 23 + i * 13, floor - 9, 8, 8, '#8a6454'); }
  tinyParcel(ctx, cx + 15, floor - 25, 1); box(ctx, cx - 25, floor - 18, 10, 2, INK.e); box(ctx, cx - 24, floor - 20, 10, 2, INK.E);
  const fx = wide ? w - 58 : w - 45;
  glow(ctx, fx + 20, floor + 5, 44, 12, '#a8704a', 0.75);
  hearth(ctx, fx, floor, t);
  // rug
  const rw = Math.min(150, w * 0.5), rx = (w - rw) / 2;
  box(ctx, rx, h - 13, rw, 11, INK.R); box(ctx, rx + 2, h - 12, rw - 4, 9, INK.r);
  for (let x = rx + 5; x < rx + rw - 4; x += 8) box(ctx, x, h - 8, 3, 1, INK.y);
  garland(ctx, w, 0, t);
  crowd(ctx, guests, w, h, t);
}

export function paintTradingPost(ctx: Ctx, { w, h, t }: Frame, guests: Guest[], stock: number[] = [0, 1, 2, 3, 4, 5, 6, 7]) {
  const floor = h - 24, wide = w > 260, cx = Math.round(w / 2);
  box(ctx, 0, 0, w, floor, '#2c3c50');
  for (let y = 0, k = 0; y < floor; y += 8, k++) { box(ctx, 0, y, w, 1, '#223043'); for (let x = (k % 2) * 23; x < w; x += 46) box(ctx, x, y, 1, 8, '#223043'); }
  floorboards(ctx, w, floor, h - floor, '#5b4640', '#6c544b', '#463531');
  // lamplight
  const lamps = wide ? [cx - 62, cx + 62] : [cx - 38, cx + 38];
  lamps.forEach((x) => glow(ctx, x, 26, 40, 26, '#6d6470', 0.7));
  glow(ctx, cx, floor - 16, 52, 24, '#7a6659', 0.8);
  // shelves of parcels
  const shelf = (x: number, y: number, n: number, from: number) => {
    for (let i = 0; i < n; i++) parcel(ctx, x + 2 + i * 18, y - 16, stock[(from + i) % stock.length], (from + i) % 3);
    framed(ctx, x, y, n * 18 + 4, 4, INK.C); box(ctx, x + 1, y + 1, n * 18 + 2, 1, INK.c);
    box(ctx, x + 4, y + 4, 3, 3, INK.k); box(ctx, x + n * 18 - 3, y + 4, 3, 3, INK.k);
  };
  const n = wide ? Math.min(6, Math.floor((cx - 78) / 18)) : 2;
  shelf(wide ? 12 : 4, floor - 14, n, 0); shelf(w - n * 18 - (wide ? 16 : 8), floor - 14, n, 4);
  // elephant and counter
  stamp(ctx, 'elephant', cx - 16, floor - 40, { frame: t % 26 < 13 ? 0 : 1 });
  framed(ctx, cx - 34, floor - 15, 68, 17, INK.t); box(ctx, cx - 37, floor - 17, 74, 3, INK.k); box(ctx, cx - 36, floor - 17, 72, 2, INK.y);
  for (let i = 0; i < 6; i++) box(ctx, cx - 30 + i * 11, floor - 11, 1, 12, INK.T);
  tinyParcel(ctx, cx + 19, floor - 26, 0); stamp(ctx, 'coin', cx - 31, floor - 28);
  // awning
  for (let x = 0; x < w; x++) {
    const s = Math.floor((x - cx + 600) / 10) % 2, e = (x - cx + 600) % 10, deep = e === 0 || e === 9 ? 9 : e === 1 || e === 8 ? 11 : 12;
    box(ctx, x, 0, 1, deep + 1, INK.k); box(ctx, x, 0, 1, deep, s ? INK.e : INK.r); box(ctx, x, deep - 2, 1, 2, s ? INK.E : INK.R);
  }
  lamps.forEach((x, i) => { box(ctx, x, 12, 1, 7, INK.k); stamp(ctx, 'lantern', x - 6, 18 + (Math.floor(t / 14 + i) % 4 === 0 ? 1 : 0)); });
  const rw = Math.min(150, w * 0.5), rx = (w - rw) / 2;
  box(ctx, rx, h - 13, rw, 11, INK.g); box(ctx, rx + 2, h - 12, rw - 4, 9, INK.G);
  for (let x = rx + 5; x < rx + rw - 4; x += 8) { box(ctx, x, h - 9, 3, 3, INK.y); box(ctx, x + 1, h - 8, 1, 1, INK.G); }
  if (wide) lights(ctx, cx - 62, 14, cx + 62, 14, 4, t, 6);
  crowd(ctx, guests, w, h, t);
}

/** Repeating wallpaper tiles behind the paper panels. */
export function wallpaper(place: 'town' | 'post' | 'trade'): string {
  const [cv, ctx] = makeCanvas(32, 32);
  const dot = (x: number, y: number, c: string) => box(ctx, x, y, 1, 1, c);
  if (place === 'post') {
    box(ctx, 0, 0, 32, 32, '#1f4335');
    for (const [ox, oy] of [[8, 8], [24, 24]]) for (const [i, j] of [[0, -3], [0, -2], [0, 2], [0, 3], [-3, 0], [-2, 0], [2, 0], [3, 0], [-2, -2], [2, -2], [-2, 2], [2, 2], [0, 0]]) dot(ox + i, oy + j, '#274f3f');
    for (const [ox, oy] of [[24, 8], [8, 24]]) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) dot(ox + i, oy + j, '#1a392d');
  } else if (place === 'trade') {
    box(ctx, 0, 0, 32, 32, '#263547');
    for (let y = 0, k = 0; y < 32; y += 8, k++) { box(ctx, 0, y, 32, 1, '#213042'); box(ctx, (k * 13) % 32, y, 1, 8, '#213042'); box(ctx, (k * 13 + 9) % 32, y + 4, 7, 1, '#2b3b4f'); }
  } else {
    box(ctx, 0, 0, 32, 32, '#dce7eb');
    for (const [x, y, l] of [[4, 5, 5], [20, 12, 7], [9, 22, 4], [25, 28, 5]]) { box(ctx, x, y, l, 1, '#eef4f4'); box(ctx, x + 1, y + 1, l, 1, '#cfdde4'); }
  }
  return cv.toDataURL();
}
