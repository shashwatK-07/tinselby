import { useEffect, useState, useSyncExternalStore } from 'react';
import { useStill } from '../lib/prefs';
import { sfx } from '../lib/sfx';
import { Sprite } from '../pixel/Sprite';
import type { SpriteName } from '../pixel/sprites';

type Toast = { id: number; text: string; who: SpriteName; bad: boolean };
let toast: Toast | null = null;
const subs = new Set<() => void>();
const set = (t: Toast | null) => { toast = t; subs.forEach((s) => s()); };

/** A villager tells you something, in a dialogue box. */
export function say(text: string, who: SpriteName = 'postmaster') { sfx('page'); set({ id: Date.now(), text, who, bad: false }); }
export function sayOops(e: unknown, who: SpriteName = 'snowman') {
  sfx('oops');
  const text = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String(e.message) : String(e);
  set({ id: Date.now(), text: /failed to fetch|networkerror/i.test(text) ? 'The snow has taken the lines down. Check your connection and try again.' : text, who, bad: true });
}

export function Toasts() {
  const t = useSyncExternalStore((l) => { subs.add(l); return () => { subs.delete(l); }; }, () => toast);
  return t && <Box key={t.id} {...t} />;
}

function Box({ text, who, bad }: Toast) {
  const still = useStill();
  const [n, setN] = useState(still ? text.length : 0);
  useEffect(() => {
    if (still) return;
    const i = setInterval(() => setN((v) => (v >= text.length ? (clearInterval(i), v) : v + 2)), 22);
    return () => clearInterval(i);
  }, [text, still]);
  useEffect(() => { const i = setTimeout(() => set(null), 3600 + text.length * 55); return () => clearTimeout(i); }, [text]);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[max(12px,env(safe-area-inset-bottom))] z-50 flex justify-center px-3 max-md:bottom-[calc(76px+env(safe-area-inset-bottom))]">
      <button type="button" onClick={() => set(null)} aria-label={`${text} Dismiss.`} className="pix drop-in pointer-events-auto flex w-full max-w-xl items-center gap-4 p-3 pr-5 text-left"
        style={{ ['--edge' as string]: bad ? 'var(--color-berry-700)' : 'var(--color-line)', ['--fill' as string]: 'var(--color-paper-100)', ['--cast' as string]: '0 16px 30px -8px rgb(21 30 42 / 0.5)' }}>
        <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden" style={{ background: bad ? 'var(--color-berry-300)' : 'var(--color-pine-300)' }}><Sprite name={who} scale={who === 'postmaster' ? 2 : who === 'elephant' ? 2 : 3} idle /></span>
        <span aria-hidden className="font-pixel text-[21px] leading-[1.15]">{text.slice(0, n)}<span className="opacity-0">{text.slice(n)}</span></span>
      </button>
      <span role="status" className="sr-only">{text}</span>
    </div>
  );
}
