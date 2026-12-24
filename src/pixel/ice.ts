import { makeCanvas, type Ctx } from './draw';

/** Screen pixels in one pixel of ice. */
export const ICE = 3;
export type Spike = { x: number; w: number; len: number; /** 0 frozen, 1 falls */ heat: number; /** 0 gone, 1 full size */ grown: number; gone: number; drip: number };
/** A stretch, in ice pixels, where something needs to stay readable. */
export type Clear = { from: number; to: number; max: number };

const GLINT = 'rgba(255,255,255,.98)', LIGHT = 'rgba(226,244,251,.94)', PALE = 'rgba(190,226,243,.82)', BODY = 'rgba(150,202,230,.76)', DEEP = 'rgba(104,160,200,.78)', EDGE = 'rgba(58,98,140,.74)';

/** Clusters of long and short spikes, never touching. */
export function growSpikes(width: number, max: number, clear: Clear[] = [], r: () => number = Math.random): Spike[] {
  const out: Spike[] = [];
  let x = 1 + Math.floor(r() * 4);
  while (x < width - 3) {
    const wave = 0.5 + 0.5 * Math.sin(x / 13) * Math.cos(x / 31);
    let len = Math.round(max * Math.min(1, 0.12 + 0.36 * wave + 0.64 * r() ** 1.8));
    let w = len > 17 ? 9 + 2 * Math.floor(r() * 2) : len > 11 ? 7 + 2 * Math.floor(r() * 2) : len > 6 ? 5 : 3;
    if (x + w > width) break;
    for (const c of clear) if (x + w > c.from && x < c.to) { len = Math.min(len, c.max); w = Math.min(w, 3); }
    if (len >= 2) out.push({ x, w, len, heat: 0, grown: 1, gone: 0, drip: 0 });
    x += w + 1 + Math.floor(r() * (r() < 0.25 ? 12 : 4));
  }
  return out;
}

/** How long a spike is right now: warmth wears down the tip before the base lets go. */
export const reach = (s: Spike) => Math.max(1, Math.round(s.len * s.grown * (1 - 0.22 * s.heat)));

/** Ridged like real ice: a bright cold edge, a cloudy core with trapped bubbles, a dark far side. */
export function drawSpike(ctx: Ctx, s: Spike, x: number, y: number) {
  const len = reach(s), full = Math.max(1, Math.round(s.w * Math.min(1, 0.4 + s.grown))), seed = s.x * 7 + s.len * 3;
  const dot = (i: number, j: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(x + i, y + j, 1, 1); };
  for (let j = 0; j < len; j++) {
    const ridge = len > 9 && j > 2 && j < len - 4 && (j + seed) % 6 < 2 ? 1 : 0;
    const w = Math.max(1, Math.min(full, Math.round(full * (1 - j / len) ** 0.72) + ridge)), left = Math.floor((s.w - w) / 2);
    for (let i = 0; i < w; i++) {
      const far = w - 1 - i;
      let c = i === 0 ? LIGHT : far === 0 ? EDGE : far === 1 && w > 4 ? DEEP : i === 1 && w > 5 ? PALE : BODY;
      if (w === 1) c = j >= len - 2 ? GLINT : PALE;
      else if (w === 2) c = i ? DEEP : LIGHT;
      else if (ridge && i === 0) c = GLINT;
      // A darker seam wanders down the middle of the big ones.
      else if (w > 5 && i === Math.floor(w / 2) + ((j >> 2) + seed) % 2 && j % 7 !== 6) c = DEEP;
      dot(left + i, j, c);
    }
    // Trapped air: a bright speck with its shadow underneath.
    if (w > 4 && (j * 5 + seed) % 11 === 0 && j > 1) { dot(left + 2, j, GLINT); dot(left + 3, j, PALE); }
  }
  // Thin runners frozen against the base.
  if (s.w > 6 && s.grown === 1) for (const [i, n] of [[0, 3 + (seed % 3)], [s.w - 1, 2 + (seed % 4)]]) for (let j = 0; j < n; j++) dot(i, j, j === n - 1 ? GLINT : i ? DEEP : LIGHT);
}

/** The frozen lip the spikes hang from: settled snow on top, ice below, a pale sheen fading out. */
export const LIP = 3;
export function drawLip(ctx: Ctx, width: number, height: number) {
  for (const [to, a] of [[0.3, 0.13], [0.6, 0.08], [1, 0.045]] as const) {
    ctx.fillStyle = `rgba(178,220,242,${a})`; ctx.fillRect(0, 0, width, Math.round(height * to));
  }
  for (let x = 0; x < width; x++) {
    const lump = Math.sin(x * 0.31) + Math.sin(x * 0.13 + 2), snow = lump > 0.9 ? 3 : lump > -0.4 ? 2 : 1, d = LIP + (Math.sin(x * 0.7) + Math.sin(x * 0.23 + 2) > 0.6 ? 1 : 0);
    ctx.fillStyle = BODY; ctx.fillRect(x, 0, 1, d);
    ctx.fillStyle = GLINT; ctx.fillRect(x, 0, 1, snow);
    ctx.fillStyle = PALE; ctx.fillRect(x, snow, 1, 1);
    ctx.fillStyle = x % 9 === 4 ? LIGHT : DEEP; ctx.fillRect(x, d, 1, 1);
  }
}

const HANDLE = ['.......kcck.....', '........kcBk....', '.........kcBk...', '..........kcBk..', '...........kcBk.', '............kkk.', '................'];
const FLAMES = [
  ['....o...........', '...oo...........', '...oyo..........', '..ooyoo.........', '.ooyyyoo........', '.oyywyyo........', '.oywwwyokk......', '..oywwyokck.....', '...ooookcck.....'],
  ['......o.........', '..o..oo.........', '..oo.oyo........', '..oyooyo........', '.ooyyyyoo.......', '.oyywwyyo.......', '.oywwwyokk......', '..oywwyokck.....', '...ooookcck.....'],
  ['..o.............', '..oo............', '.ooyo..o........', '.oyyoooo........', '.oyyyyyo........', '.oyywwyo........', '.ooywwyokk......', '..oywyyokck.....', '...ooookcck.....'],
];
const FIRE: Record<string, string> = { o: '#e07b39', y: '#f6c453', w: '#fff3c4', k: '#2a2733', c: '#a5826a', B: '#765747' };
/** Where the flame is, in torch pixels. The pointer clicks from here. */
export const FLAME = 4;

export const torches = () => FLAMES.map((rows) => {
  const [c, ctx] = makeCanvas(32, 32);
  [...rows, ...HANDLE].forEach((row, y) => [...row].forEach((k, x) => { if (FIRE[k]) { ctx.fillStyle = FIRE[k]; ctx.fillRect(x * 2, y * 2, 2, 2); } }));
  return c;
});
