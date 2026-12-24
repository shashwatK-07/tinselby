import { INK, SCARVES, type InkKey, type Scarf } from './palette';
import { GLYPHS, breath, grid, type GlyphName, type SpriteName } from './sprites';

export type Ctx = CanvasRenderingContext2D;

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return [c, c.getContext('2d')!];
}

function paint(ctx: Ctx, rows: string[], x: number, y: number, scarf: Scarf) {
  const [s1, s2] = SCARVES[scarf];
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const c = row[i];
      if (c === '.') continue;
      ctx.fillStyle = c === '1' ? s1 : c === '2' ? s2 : INK[c as InkKey];
      ctx.fillRect(x + i, y + j, 1, 1);
    }
  });
}

/** Two frames side by side: at rest, and mid-breath. Cached for the life of the page. */
const strips = new Map<string, HTMLCanvasElement>();
export function spriteStrip(name: SpriteName, scarf: Scarf = 'cranberry'): HTMLCanvasElement {
  const id = `${name}/${scarf}`;
  let c = strips.get(id);
  if (!c) {
    const rows = grid(name);
    const [canvas, ctx] = makeCanvas(rows[0].length * 2, rows.length);
    paint(ctx, rows, 0, 0, scarf);
    paint(ctx, breath(name), rows[0].length, 0, scarf);
    strips.set(id, (c = canvas));
  }
  return c;
}

export function stamp(
  ctx: Ctx, name: SpriteName, x: number, y: number,
  { scarf = 'cranberry', frame = 0, flip = false }: { scarf?: Scarf; frame?: 0 | 1; flip?: boolean } = {},
) {
  const strip = spriteStrip(name, scarf);
  const w = strip.width / 2;
  x = Math.round(x); y = Math.round(y);
  if (!flip) return ctx.drawImage(strip, frame * w, 0, w, strip.height, x, y, w, strip.height);
  ctx.save();
  ctx.translate(x + w, y);
  ctx.scale(-1, 1);
  ctx.drawImage(strip, frame * w, 0, w, strip.height, 0, 0, w, strip.height);
  ctx.restore();
}

/* ---------- Gift wrap ---------- */

type Pattern = (x: number, y: number) => boolean;
const dots: Pattern = (x, y) => (y % 6 === 1 && x % 6 === 1) || (y % 6 === 4 && x % 6 === 4);
const stripes: Pattern = (x, y) => (x + y) % 6 < 2;
const checks: Pattern = (x, y) => (Math.floor(x / 3) + Math.floor(y / 3)) % 2 === 0;
const plaid: Pattern = (x, y) => x % 6 === 1 || y % 6 === 2;
const flakes: Pattern = (x, y) => {
  const a = x % 8, b = y % 8;
  return (a === 2 && b > 0 && b < 4) || (b === 2 && a > 0 && a < 4) || (a === 6 && b === 6);
};
const zig: Pattern = (x, y) => { const d = x % 6; return y % 5 === (d < 3 ? d : 5 - d); };
const pins: Pattern = (x) => x % 4 === 1;
const chevrons: Pattern = (x, y) => (y + Math.abs((x % 8) - 4)) % 6 < 2;

/** paper, pattern ink, ribbon, ribbon shadow */
export const WRAPS: { name: string; paper: string; mark: string; ribbon: string; shade: string; pattern: Pattern }[] = [
  { name: 'cranberry dots', paper: INK.r, mark: INK.P, ribbon: INK.y, shade: INK.Y, pattern: dots },
  { name: 'evergreen snow', paper: INK.G, mark: INK.w, ribbon: INK.r, shade: INK.R, pattern: flakes },
  { name: 'butter stripe', paper: INK.y, mark: INK.l, ribbon: INK.G, shade: INK.g, pattern: stripes },
  { name: 'midnight zigzag', paper: INK.n, mark: INK.b, ribbon: INK.y, shade: INK.Y, pattern: zig },
  { name: 'gingham', paper: INK.e, mark: INK.p, ribbon: INK.r, shade: INK.R, pattern: checks },
  { name: 'sage plaid', paper: INK.s, mark: INK.G, ribbon: INK.e, shade: INK.E, pattern: plaid },
  { name: 'kraft pinstripe', paper: INK.C, mark: INK.c, ribbon: INK.r, shade: INK.R, pattern: pins },
  { name: 'icy chevron', paper: INK.b, mark: INK.w, ribbon: INK.n, shade: INK.N, pattern: chevrons },
];

const darker = (hex: string, k = 0.8) => {
  const n = parseInt(hex.slice(1), 16);
  // Shadows lean blue, as they would on snow.
  const [r, g, b] = [(n >> 16) * k * 0.96, ((n >> 8) & 255) * k * 0.98, Math.min(255, (n & 255) * k * 1.06)];
  return `rgb(${r | 0},${g | 0},${b | 0})`;
};

function wrapFace(ctx: Ctx, x: number, y: number, w: number, h: number, wrap: number, oy = 0) {
  const { paper, mark, pattern } = WRAPS[wrap % WRAPS.length];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const shade = i >= w - Math.max(1, Math.round(w * 0.12)) || j >= h - 1;
    const base = pattern(i, j + oy) ? mark : paper;
    ctx.fillStyle = shade ? darker(base) : base;
    ctx.fillRect(x + i, y + j, 1, 1);
  }
}

export function presentBox(ctx: Ctx, x: number, y: number, w: number, h: number, wrap: number) {
  const { ribbon, shade } = WRAPS[wrap % WRAPS.length];
  ctx.fillStyle = INK.k; ctx.fillRect(x, y, w, h);
  wrapFace(ctx, x + 1, y, w - 2, h - 1, wrap, 3);
  const rw = Math.max(2, Math.round(w / 7)), rx = x + Math.floor((w - rw) / 2);
  ctx.fillStyle = ribbon; ctx.fillRect(rx, y, rw, h - 1);
  ctx.fillStyle = shade; ctx.fillRect(rx + rw - 1, y, 1, h - 1);
  ctx.fillStyle = darker(WRAPS[wrap % WRAPS.length].paper, 0.66);
  ctx.fillRect(x + 1, y, w - 2, 1);
}

export function presentLid(ctx: Ctx, x: number, y: number, w: number, h: number, wrap: number) {
  const { ribbon, shade } = WRAPS[wrap % WRAPS.length];
  ctx.fillStyle = INK.k; ctx.fillRect(x, y, w, h); 
  wrapFace(ctx, x + 1, y + 1, w - 2, h - 2, wrap);
  const rw = Math.max(2, Math.round(w / 7)), rx = x + Math.floor((w - rw) / 2);
  ctx.fillStyle = ribbon; ctx.fillRect(rx, y + 1, rw, h - 2);
  ctx.fillStyle = shade; ctx.fillRect(rx + rw - 1, y + 1, 1, h - 2);
}

const BOW_SMALL = ['.kk...kk.', 'k11k.k11k', 'k121k121k', '.k11111k.', '..kk1kk..'];
const BOW_BIG = [
  '...kkkk.......kkkk...',
  '..k1111k.....k1111k..',
  '.k111111k...k111111k.',
  'k11122111k.k11122111k',
  'k112kk2111k1112kk211k',
  'k112kkk2111112kkk211k',
  'k1112kkk21112kkk2111k',
  '.k1111222121222111 1k.'.replace(' ', ''),
  '..kk1111112111111kk..',
  '....kkkk11111kkkk....',
  '......kk12121kk......',
];
export function bow(ctx: Ctx, cx: number, bottom: number, wrap: number, big = false) {
  const { ribbon, shade } = WRAPS[wrap % WRAPS.length];
  const rows = big ? BOW_BIG : BOW_SMALL;
  const x = Math.round(cx - rows[0].length / 2), y = bottom - rows.length;
  rows.forEach((r, j) => [...r].forEach((c, i) => {
    if (c === '.') return;
    ctx.fillStyle = c === 'k' ? INK.k : c === '1' ? ribbon : shade;
    ctx.fillRect(x + i, y + j, 1, 1);
  }));
}

/** 16x16 parcel. Three silhouettes so a pile never looks copy-pasted. */
export const PARCEL = 16;
export function parcel(ctx: Ctx, x: number, y: number, wrap: number, shape = wrap % 3) {
  x = Math.round(x); y = Math.round(y);
  const [w, h] = ([[13, 8], [11, 9], [15, 6]] as const)[shape % 3];
  const bx = x + Math.floor((16 - w) / 2), by = y + 16 - h;
  presentBox(ctx, bx + 1, by, w - 2, h, wrap);
  presentLid(ctx, bx, by - 3, w, 4, wrap);
  bow(ctx, x + 8, by - 2, wrap);
}

const urls = new Map<string, string>();
function cachedUrl(id: string, make: () => HTMLCanvasElement) {
  let u = urls.get(id);
  if (!u) urls.set(id, (u = make().toDataURL()));
  return u;
}
export const spriteUrl = (name: SpriteName, scarf?: Scarf) =>
  cachedUrl(`s/${name}/${scarf ?? ''}`, () => spriteStrip(name, scarf));
export const parcelUrl = (wrap: number) => cachedUrl(`p/${wrap}`, () => {
  const [c, ctx] = makeCanvas(PARCEL, PARCEL);
  parcel(ctx, 0, 0, wrap);
  return c;
});
export const wrapUrl = (wrap: number) => cachedUrl(`w/${wrap}`, () => {
  const [c, ctx] = makeCanvas(24, 30);
  const { paper, mark, pattern } = WRAPS[wrap % WRAPS.length];
  for (let j = 0; j < 30; j++) for (let i = 0; i < 24; i++) {
    ctx.fillStyle = pattern(i, j) ? mark : paper;
    ctx.fillRect(i, j, 1, 1);
  }
  return c;
});
export const glyphUrl = (name: GlyphName) => cachedUrl(`g/${name}`, () => {
  const [c, ctx] = makeCanvas(10, 10);
  GLYPHS[name].split('|').forEach((r, j) => [...r].forEach((v, i) => v === '#' && ctx.fillRect(i, j, 1, 1)));
  return c;
});
