import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { useStill } from '../lib/prefs';
import { sfx } from '../lib/sfx';
import type { Villager } from '../lib/types';
import { bow, makeCanvas, presentBox, presentLid, WRAPS } from '../pixel/draw';
import { Sprite } from '../pixel/Sprite';

/** Big present, in pieces, so each part can move on its own. */
function pieces(wrap: number) {
  const url = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => { const [cv, c] = makeCanvas(w, h); draw(c); return { src: cv.toDataURL(), w, h }; };
  return {
    box: url(50, 34, (c) => presentBox(c, 0, 0, 50, 34, wrap)),
    lid: url(56, 23, (c) => { presentLid(c, 0, 11, 56, 12, wrap); bow(c, 28, 12, wrap, true); }),
  };
}

function rays() {
  const [cv, c] = makeCanvas(120, 90);
  for (let y = 0; y < 90; y++) for (let x = 0; x < 120; x++) {
    const dx = x - 60, dy = y - 60, d = Math.hypot(dx, dy) / 62, a = Math.atan2(dy, dx);
    if (d < 1 && Math.sin(a * 12) > d * 1.1 - 0.25) { c.fillStyle = d < 0.4 ? '#f6e3b0' : d < 0.7 ? '#eacb83' : '#c79a4b'; if ((x + y) % 2 || d < 0.55) c.fillRect(x, y, 1, 1); }
  }
  return cv.toDataURL();
}

export const wrapFor = (id: string) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % WRAPS.length;

type Phase = 'wrapped' | 'shaking' | 'open';

export function Reveal({ recipient, opened, onOpen, children }: { recipient: Villager; opened: boolean; onOpen: () => Promise<void> | void; children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>(opened ? 'open' : 'wrapped');
  const [fresh, setFresh] = useState(false);
  const still = useStill();
  const wrap = wrapFor(recipient.id);
  const art = useMemo(() => ({ ...pieces(wrap), rays: rays() }), [wrap]);
  const s = 'var(--s)';
  const piece = (p: { src: string; w: number; h: number }): CSSProperties => ({ width: `calc(${p.w} * ${s})`, height: `calc(${p.h} * ${s})`, background: `url(${p.src}) 0 0 / 100% 100%`, imageRendering: 'pixelated' });

  const open = () => {
    if (phase !== 'wrapped') return;
    setPhase('shaking'); setFresh(true); sfx('tick');
    setTimeout(() => { setPhase('open'); sfx('reveal'); void onOpen(); }, still ? 0 : 620);
  };

  return (
    <div>
      <div className={`pix reveal reveal-${phase} ${fresh ? 'fresh' : ''}`} style={{ ['--fill' as string]: 'var(--color-pine-800)', ['--cast' as string]: '0 20px 30px -12px rgb(10 20 18 / 0.6)' }}>
        <div aria-hidden className="reveal-rays" style={{ backgroundImage: `url(${art.rays})` }} />
        {phase === 'open' && fresh && Array.from({ length: 16 }, (_, i) => (
          <span key={i} aria-hidden className="reveal-spark" style={{ ['--a' as string]: `${(i / 16) * 360}deg`, ['--d' as string]: `${120 + (i % 4) * 34}px`, animationDelay: `${(i % 5) * 45}ms` }}><Sprite name={i % 3 ? 'star' : 'frost'} scale={i % 2 ? 1 : 2} /></span>
        ))}
        {phase !== 'open' && <div className="absolute inset-x-4 top-7 text-center text-paper-200"><p className="font-pixel text-[30px] leading-tight sm:text-4xl">There’s a parcel here for you</p><p className="mt-1 text-paper-300">Make sure nobody’s looking over your shoulder.</p></div>}

        {phase === 'open' && (
          <div className="reveal-card" role="status">
            <div className="pix px-7 pt-9 pb-6 text-center sm:px-12" style={{ ['--fill' as string]: 'var(--color-paper-100)' }}>
              <span aria-hidden className="absolute top-3 left-1/2 h-3.5 w-3.5 -translate-x-1/2 bg-pine-800 shadow-[0_0_0_3px_var(--color-butter-600)]" />
              <p className="font-hand text-2xl leading-none text-mute">You’re the Secret Santa for</p>
              <div className="mt-3"><Sprite name={recipient.villager} scarf={recipient.scarf} scale={6} idle /></div>
              <p className="mt-2 max-w-[min(420px,70vw)] font-pixel text-[clamp(38px,9vw,58px)] leading-[0.95] wrap-break-word">{recipient.name}</p>
              {recipient.blurb && <p className="mt-2 max-w-72 font-hand text-xl leading-6 text-mute">“{recipient.blurb}”</p>}
            </div>
          </div>
        )}

        <button type="button" onClick={open} disabled={phase !== 'wrapped'} aria-label="Open your present" aria-hidden={phase === 'open'} tabIndex={phase === 'open' ? -1 : 0} className="reveal-gift">
          <span className="reveal-lid" style={piece(art.lid)} />
          <span className="reveal-box" style={piece(art.box)} />
          {phase === 'wrapped' && <span className="pix mt-5 inline-block px-4 pt-2 pb-1.5 font-pixel text-2xl leading-none text-ink" style={{ ['--fill' as string]: 'var(--color-butter-400)' }}>Open it</span>}
        </button>
      </div>
      {phase === 'open' && (
        <div className={fresh ? 'reveal-after' : ''}>
          <p className="on-wall mt-4 mb-6 text-center text-sm text-paper-300">Only you can see this. <button type="button" className="underline underline-offset-3 hover:text-butter-200" onClick={() => { setFresh(false); setPhase('wrapped'); }}>Wrap it back up</button></p>
          {children}
        </div>
      )}
    </div>
  );
}
