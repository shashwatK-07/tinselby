import { makeCanvas, type Ctx } from './draw';

/** Screen pixels in one pixel of ice. */
export const ICE = 3;
export type Spike = { x: number; w: number; len: number; /** 0 frozen, 1 falls */ heat: number; /** 0 gone, 1 full size */ grown: number; gone: number; drip: number };
/** A stretch, in ice pixels, where something needs to stay readable. */
export type Clear = { from: number; to: number; max: number };

const LIGHT = 'rgba(240,250,253,.95)', BODY = 'rgba(168,214,236,.74)', DEEP = 'rgba(104,160,200,.72)', EDGE = 'rgba(52,86,124,.6)';

/** Clusters of long and short spikes, never touching. */
export function growSpikes(width: number, max: number, clear: Clear[] = [], r: () => number = Math.random): Spike[] {
  const out: Spike[] = [];
  let x = 1 + Math.floor(r() * 4);
  while (x < width - 3) {
    const wave = 0.5 + 0.5 * Math.sin(x / 13) * Math.cos(x / 31);
    let len = Math.round(max * Math.min(1, 0.14 + 0.36 * wave + 0.62 * r() ** 1.7));
    let w = len > 10 ? 7 : len > 5 ? 5 : 3;
    if (x + w > width) break;
    for (const c of clear) if (x + w > c.from && x < c.to) { len = Math.min(len, c.max); w = Math.min(w, 3); }
    if (len >= 2) out.push({ x, w, len, heat: 0, grown: 1, gone: 0, drip: 0 });
    x += w + 1 + Math.floor(r() * (r() < 0.25 ? 12 : 4));
  }
  return out;
}

/** How long a spike is right now: warmth wears down the tip before the base lets go. */
export const reach = (s: Spike) => Math.max(1, Math.round(s.len * s.grown * (1 - 0.22 * s.heat)));

export function drawSpike(ctx: Ctx, s: Spike, x: number, y: number) {
  const len = reach(s), full = Math.max(1, Math.round(s.w * Math.min(1, 0.4 + s.grown)));
  for (let j = 0; j < len; j++) {
    const w = Math.max(1, Math.round(full * (1 - j / len) ** 0.6)), left = x + Math.floor((s.w - w) / 2);
    for (let i = 0; i < w; i++) {
      ctx.fillStyle = w === 1 ? (j >= len - 1 ? LIGHT : BODY) : i === 0 ? (j % 5 === 3 ? BODY : LIGHT) : i === w - 1 ? (w > 3 ? EDGE : DEEP) : i > w / 2 ? DEEP : BODY;
      ctx.fillRect(left + i, y + j, 1, 1);
    }
  }
}

/** The frozen lip the spikes hang from, with a pale sheen fading out below it. */
export function drawLip(ctx: Ctx, width: number, height: number) {
  for (const [to, a] of [[0.3, 0.13], [0.6, 0.08], [1, 0.045]] as const) {
    ctx.fillStyle = `rgba(178,220,242,${a})`; ctx.fillRect(0, 0, width, Math.round(height * to));
  }
  for (let x = 0; x < width; x++) {
    const d = 2 + (Math.sin(x * 0.7) + Math.sin(x * 0.23 + 2) > 0.7 ? 1 : 0);
    ctx.fillStyle = LIGHT; ctx.fillRect(x, 0, 1, 1);
    ctx.fillStyle = BODY; ctx.fillRect(x, 1, 1, d - 1);
    ctx.fillStyle = DEEP; ctx.fillRect(x, d, 1, 1);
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
