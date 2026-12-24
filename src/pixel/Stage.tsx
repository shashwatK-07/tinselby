import { useEffect, useRef, type ReactNode } from 'react';
import type { Ctx } from './draw';
import { ledges, type Ledge, type Surface } from './ledges';
import { useMotionPrefs } from '../lib/prefs';

export type Frame = { w: number; h: number; t: number; snow: boolean };
export type Painter = (ctx: Ctx, f: Frame) => void;

export const FPS = 12;

/** One art pixel in screen pixels. Always a whole number, so the grid stays square. */
export const stageScale = (cssWidth: number) => (cssWidth < 640 ? 2 : cssWidth < 1100 ? 3 : 4);

/**
 * A low-resolution canvas blown up to fill its box. It redraws at 12fps while
 * visible, and holds a single frame when the visitor prefers reduced motion.
 */
export function Stage({ paint, className = '', label, scale, surface, children }: {
  paint: Painter; className?: string; label: string; scale?: (w: number, h: number) => number; surface?: (w: number, h: number) => Surface; children?: ReactNode;
}) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const painter = useRef(paint);
  painter.current = paint;
  const { still, snow } = useMotionPrefs();

  useEffect(() => {
    const el = host.current!, cv = canvas.current!, ctx = cv.getContext('2d')!;
    let t = 240, visible = true, timer = 0, w = 0, h = 0;
    const ledge: Ledge | null = surface ? { canvas: cv, scale: 1, surface: { top: [], give: [] } } : null;
    if (ledge) ledges.add(ledge);
    const draw = () => { if (w && h) painter.current(ctx, { w, h, t, snow }); };
    const fit = () => {
      const s = (scale ?? stageScale)(el.clientWidth, el.clientHeight);
      w = Math.ceil(el.clientWidth / s); h = Math.ceil(el.clientHeight / s);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      if (ledge && w && h) { ledge.scale = s; ledge.surface = surface!(w, h); }
      cv.style.width = `${w * s}px`; cv.style.height = `${h * s}px`;
      draw();
    };
    const run = () => {
      window.clearInterval(timer);
      if (visible && !document.hidden) timer = window.setInterval(() => { if (!still) t++; draw(); }, still ? 250 : 1000 / FPS);
    };
    const ro = new ResizeObserver(fit);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); });
    ro.observe(el); io.observe(el);
    document.addEventListener('visibilitychange', run);
    fit(); run();
    return () => { if (ledge) ledges.delete(ledge); window.clearInterval(timer); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', run); };
  }, [still, snow, scale, surface]);

  return (
    <div ref={host} className={`relative overflow-hidden ${className}`}>
      <canvas ref={canvas} role="img" aria-label={label} className="absolute left-0 top-0" style={{ imageRendering: 'pixelated' }} />
      {children}
    </div>
  );
}
