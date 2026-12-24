import { useEffect, useRef } from 'react';
import { useMotionPrefs } from '../lib/prefs';
import { drip, shatter } from '../lib/sfx';
import { ledges } from '../pixel/ledges';
import { makeCanvas } from '../pixel/draw';
import { drawLip, drawSpike, FLAME, growSpikes, ICE, LIP, reach, torches, type Clear, type Spike } from '../pixel/ice';

type Row = { canvas: HTMLCanvasElement; spikes: Spike[]; max: number; draw: () => void };
const rows = new Set<Row>();

/** Icicles along the top edge of the nearest positioned parent. Purely decorative. */
export function Ice({ max: most = 18 }: { max?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { snow } = useMotionPrefs();
  useEffect(() => {
    if (!snow) return;
    const canvas = ref.current!, ctx = canvas.getContext('2d')!, host = canvas.parentElement!.parentElement!;
    // Shorter windows put the title higher, so the ice stops sooner.
    const max = Math.min(most, Math.floor(innerHeight * 0.037));
    const row: Row = { canvas, spikes: [], max, draw: () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawLip(ctx, canvas.width, canvas.height);
      for (const s of row.spikes) if (s.grown > 0) drawSpike(ctx, s, s.x + (s.heat > 0.7 ? Math.round(Math.random() * 2 - 1) : 0), LIP);
    } };
    let last = 0;
    const fit = () => {
      const width = Math.ceil(host.clientWidth / ICE);
      if (!width || width === last) return;
      last = width; canvas.width = width; canvas.height = max + LIP + 2;
      canvas.style.width = `${width * ICE}px`; canvas.style.height = `${(max + LIP + 2) * ICE}px`;
      const box = host.getBoundingClientRect();
      // Only stubby ones above links and buttons, so nothing gets harder to read.
      const clear: Clear[] = [...(host.tagName === 'HEADER' ? host.querySelectorAll('a:not([aria-hidden=true]), button') : [])].map((el) => {
        const b = el.getBoundingClientRect(); return { from: (b.left - box.left) / ICE - 1, to: (b.right - box.left) / ICE + 1, max: 3 };
      });
      row.spikes = growSpikes(width, max, clear); row.draw();
    };
    const ro = new ResizeObserver(fit);
    ro.observe(host); fit(); rows.add(row);
    return () => { ro.disconnect(); rows.delete(row); };
  }, [snow, most]);
  return snow ? <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 overflow-hidden"><canvas ref={ref} className="block max-w-none" style={{ imageRendering: 'pixelated' }} /></span> : null;
}

type Bit = { kind: 'drop' | 'ember' | 'shard'; x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; color: string; /** where it started, and how deep into the snow it settles */ from: number; sink: number };
type Faller = { art: HTMLCanvasElement; x: number; y: number; vy: number; vx: number; spin: number; turn: number; age: number; heat: number; size: number; from: number; sink: number };
const ICES = ['#f2fafd', '#cfe9f5', '#a8d6ec', '#7fb6d8', '#68a0c8'], FIRES = ['#fff3c4', '#f6c453', '#e07b39'];
const REGROW = 12;
/** How far the warmth carries in screen pixels, and how fast it melts. Fingers are wide and keep moving. */
const MOUSE = { far: 30, speed: 1 }, FINGER = { far: 44, speed: 3 };
const any = (a: number, b: number) => a + Math.random() * (b - a);

/** The torch, its warmth, and everything that comes loose. Sleeps when nothing is happening. */
export function FrostLayer() {
  const ref = useRef<HTMLCanvasElement>(null);
  const { still, snow } = useMotionPrefs();
  const off = still || !snow;
  useEffect(() => {
    if (off) return;
    const canvas = ref.current!, ctx = canvas.getContext('2d')!;
    const art = torches(), cursors = art.map((c) => `url(${c.toDataURL()}) ${FLAME * 2} ${FLAME * 2}, auto`);
    let bits: Bit[] = [], fallers: Faller[] = [], raf = 0, before = 0, clock = 0, spark = 0, plip = 0;
    let at: { x: number; y: number; touch: boolean; target: Element | null } | null = null, lit: HTMLElement | null = null, frame = -1;

    const size = () => { canvas.width = Math.ceil(innerWidth / ICE); canvas.height = Math.ceil(innerHeight / ICE); canvas.style.width = `${canvas.width * ICE}px`; canvas.style.height = `${canvas.height * ICE}px`; };
    const near = () => {
      if (!at || at.target?.closest('dialog')) return false;
      const below = at.touch ? 30 : 14;
      for (const r of rows) { const b = r.canvas.getBoundingClientRect(); if (at.x >= b.left && at.x <= b.right && at.y >= b.top - 6 && at.y <= b.bottom + below) return true; }
      // Keep it lit while chasing one on its way down.
      return fallers.some((f) => Math.hypot(at!.x / ICE - f.x, at!.y / ICE - f.y) < 16);
    };
    // A real cursor image rather than a drawn one: it never lags and can't get lost.
    const hold = (el: HTMLElement | null) => {
      const f = Math.floor(clock * 9) % art.length;
      if (el === lit && f === frame) return;
      if (lit && lit !== el) lit.style.removeProperty('cursor');
      lit = el; frame = f; el?.style.setProperty('cursor', cursors[f], 'important');
    };
    let grounds: { left: number; top: number; scale: number; tops: number[]; give: number[] }[] = [];
    /** The first roof, treetop or patch of snow below something that started at `from`, else the window's edge. */
    const floor = (x: number, from: number, sink: number, slack = 0) => {
      let y = canvas.height;
      for (const g of grounds) {
        const i = Math.floor((x * ICE - g.left) / g.scale), t = g.tops[i];
        if (t === undefined) continue;
        const edge = (g.top + t * g.scale) / ICE, give = (g.give[i] * g.scale) / ICE;
        if (from <= edge + slack + (slack && give)) y = Math.min(y, edge + give * sink);
      }
      return y;
    };
    const smash = (f: Faller, y: number) => {
      const n = 14 + Math.round(f.size * 1.7);
      for (let i = 0; i < n; i++) bits.push({ kind: 'shard', x: f.x + any(-2, 2), y: Math.min(y, canvas.height) - 2, from: y - 2, sink: Math.max(0, Math.min(1, f.sink + any(-0.2, 0.2))), vx: any(-55, 55), vy: any(-95, -15), age: 0, life: any(0.5, 1.15), size: i < n / 4 ? 3 : i < n / 2 ? 2 : 1, color: ICES[i % ICES.length] });
      shatter(f.size);
    };
    const warm = (dt: number, x: number, y: number, hot: boolean) => {
      const { far, speed } = at?.touch ? FINGER : MOUSE;
      for (const r of rows) {
        const b = r.canvas.getBoundingClientRect(); let dirty = false;
        for (const s of r.spikes) {
          if (s.grown < 1) {
            // Falling leaves a gap for a while, then the cold takes it back.
            s.gone += dt; const g = Math.max(0, Math.min(1, (s.gone - REGROW) / 4));
            if (Math.round(g * s.len) !== Math.round(s.grown * s.len) || g === 1) dirty = true;
            s.grown = g; continue;
          }
          const cx = b.left + (s.x + s.w / 2) * ICE, top = b.top + LIP * ICE, tip = top + reach(s) * ICE;
          const d = hot ? Math.hypot(x - cx, y - Math.max(top, Math.min(tip, y))) : 999, was = s.heat;
          s.heat = d < far ? s.heat + (dt * speed * (1 - d / (far * 1.4))) / (0.8 + s.len * 0.045) : Math.max(0, s.heat - dt * 0.25);
          if (s.heat !== was) dirty = true;
          const fx = cx / ICE, fy = tip / ICE;
          if (s.heat > 0.2 && d < far && (s.drip -= dt) <= 0) {
            s.drip = any(0.18, 0.5) * (1.4 - s.heat);
            bits.push({ kind: 'drop', x: fx, y: fy, from: fy, sink: Math.random(), vx: 0, vy: 4, age: 0, life: 4, size: s.len > 6 ? 2 : 1, color: ICES[1 + Math.floor(Math.random() * 2)] });
            if (plip <= 0) { drip(); plip = 0.16; }
          }
          if (s.heat >= 1) {
            const len = reach(s), box = Math.max(len, s.w) + 2, [c, cc] = makeCanvas(box, box);
            drawSpike(cc, s, Math.floor((box - s.w) / 2), Math.floor((box - len) / 2));
            fallers.push({ art: c, x: fx, y: top / ICE + len / 2, vy: 8, vx: any(-5, 5), spin: any(1.5, 4) * (Math.random() < 0.5 ? -1 : 1), turn: 0, age: 0, heat: 0, size: s.len, from: top / ICE + len / 2, sink: Math.random() });
            s.heat = 0; s.grown = 0; s.gone = 0;
          }
        }
        if (dirty) r.draw();
      }
    };
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - before) / 1000 || 0.016), W = canvas.width, H = canvas.height; before = now; clock += dt; plip -= dt;
      const hot = near(), x = at?.x ?? 0, y = at?.y ?? 0, tx = x / ICE, ty = y / ICE;
      hold(hot && !at!.touch ? (at!.target as HTMLElement) : null);
      warm(dt, x, y, hot);
      grounds = fallers.length || bits.length ? [...ledges].map((l) => { const b = l.canvas.getBoundingClientRect(); return { left: b.left, top: b.top, scale: l.scale, tops: l.surface.top, give: l.surface.give }; }) : [];
      ctx.clearRect(0, 0, W, H);
      if (hot) {
        const flick = Math.round(Math.sin(clock * 23) + Math.sin(clock * 37));
        for (const [r, a] of [[24, 0.07], [16, 0.1], [9, 0.16]] as const) { ctx.fillStyle = `rgba(244,150,62,${a})`; disc(ctx, tx, ty, r + flick, r > 9); }
        if ((spark -= dt) <= 0) { spark = any(0.04, 0.11); bits.push({ kind: 'ember', x: tx + any(-2, 2), y: ty - 1, from: 0, sink: 0, vx: any(-5, 5), vy: any(-26, -12), age: 0, life: any(0.4, 1), size: 1, color: FIRES[Math.floor(Math.random() * 3)] }); }
        if (at!.touch) ctx.drawImage(art[Math.floor(clock * 9) % art.length], 0, 0, 32, 32, Math.round(tx) - FLAME, Math.round(ty) - FLAME, 16, 16);
      }
      fallers = fallers.filter((f) => {
        f.age += dt; f.vy += 330 * dt; f.y += f.vy * dt; f.x += f.vx * dt; f.turn += f.spin * dt;
        // Follow it down with the flame and it bursts before it lands.
        if (at) f.heat += f.y - f.from > 26 && Math.hypot(tx - f.x, ty - f.y) < 9 ? dt : 0;
        const land = floor(f.x, f.from, f.sink);
        if (f.y + f.size / 2 >= land && f.age > 0.1) { smash(f, land); return false; }
        if (f.heat > 0.05) { smash(f, f.y); return false; }
        ctx.save(); ctx.imageSmoothingEnabled = false; ctx.translate(Math.round(f.x), Math.round(f.y)); ctx.rotate(Math.round(f.turn / (Math.PI / 8)) * (Math.PI / 8));
        ctx.drawImage(f.art, -Math.floor(f.art.width / 2), -Math.floor(f.art.height / 2)); ctx.restore();
        return true;
      });
      const splash: Bit[] = [];
      bits = bits.filter((b) => {
        b.age += dt; if (b.age > b.life) return false;
        b.vy += (b.kind === 'ember' ? -6 : b.kind === 'drop' ? 260 : 300) * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.kind === 'ember') b.x += Math.sin(b.age * 9 + b.life * 20) * dt * 9;
        const land = b.kind === 'ember' ? H : floor(b.x, b.from, b.sink, b.kind === 'shard' ? 8 : 0);
        if (b.y >= land - 1 && b.kind !== 'ember') {
          if (b.kind === 'drop') { for (const vx of [-14, 12]) splash.push({ ...b, kind: 'shard', size: 1, y: land - 2, from: land - 2, vx, vy: -30, age: 0, life: 0.25 }); return false; }
          b.y = land - 1; b.vy *= -0.35; b.vx *= 0.6;
        }
        ctx.globalAlpha = b.kind === 'drop' ? 0.95 : Math.ceil((1 - b.age / b.life) * 4) / 4;
        ctx.fillStyle = b.kind === 'shard' && Math.random() < 0.18 ? '#ffffff' : b.color;
        const px = Math.round(b.x), py = Math.round(b.y);
        if (b.kind === 'drop') ctx.fillRect(px, py, 1, b.size);
        else if (b.size === 3) { ctx.fillRect(px, py - 1, 1, 3); ctx.fillRect(px - 1, py, 2, 1); }
        else ctx.fillRect(px, py, b.size, b.size === 2 ? 1 : b.size);
        ctx.globalAlpha = 1; return true;
      });
      bits.push(...splash);
      const settling = [...rows].some((r) => r.spikes.some((s) => s.heat > 0 || s.grown < 1));
      raf = hot || fallers.length || bits.length || settling ? requestAnimationFrame(step) : 0;
    };
    const wake = () => { if (!raf) { before = performance.now(); raf = requestAnimationFrame(step); } };
    const move = (e: PointerEvent) => {
      const touch = e.pointerType !== 'mouse';
      if (touch && e.type === 'pointermove' && !at) return;
      at = { x: e.clientX, y: e.clientY, touch, target: e.target instanceof Element ? e.target : null };
      if (!raf && near()) wake();
    };
    const leave = (e: Event) => { if (e.type === 'pointerup' && (e as PointerEvent).pointerType === 'mouse') return; at = null; };
    size();
    const opts = { passive: true };
    addEventListener('resize', size); addEventListener('pointermove', move, opts); addEventListener('pointerdown', move, opts);
    addEventListener('pointerup', leave); addEventListener('pointercancel', leave); addEventListener('blur', leave); document.documentElement.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(raf); hold(null);
      removeEventListener('resize', size); removeEventListener('pointermove', move); removeEventListener('pointerdown', move);
      removeEventListener('pointerup', leave); removeEventListener('pointercancel', leave); removeEventListener('blur', leave); document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, [off]);
  return off ? null : <canvas ref={ref} aria-hidden="true" data-frost="" className="pointer-events-none fixed top-0 left-0 z-40 max-w-none" style={{ imageRendering: 'pixelated' }} />;
}

function disc(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, soft: boolean) {
  cx = Math.round(cx); cy = Math.round(cy);
  for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y)); ctx.fillRect(cx - w, cy + y, w * 2 + 1, 1); }
  // A dithered rim, so the light fades the way the dusk sky does.
  if (soft) for (let y = -r - 5; y <= r + 5; y++) for (let x = -r - 5; x <= r + 5; x++) { const d = Math.hypot(x, y); if (d > r && d < r + 5 && (cx + x + cy + y) % 2 === 0) ctx.fillRect(cx + x, cy + y, 1, 1); }
}
