import { useEffect, useState } from 'react';
import { liveAvailable, practising, setPractice } from '../data/api';
import { useRoute } from '../lib/router';
import { Glyph } from '../pixel/Sprite';

/** Slim ribbon so nobody mistakes the pretend town for the real one. */
export function PracticeRibbon() {
  const [page, id] = useRoute();
  const [who, setWho] = useState<{ list: { user_id: string; name: string }[]; me: string } | null>(null);
  const inside = page === 'x' ? id : undefined;
  useEffect(() => {
    if (!practising || !inside) return setWho(null);
    let on = true;
    const load = () => import('../data/practice').then((m) => m.personas(inside)).then((w) => on && setWho(w)).catch(() => {});
    void load(); const i = setInterval(load, 1500);
    return () => { on = false; clearInterval(i); };
  }, [inside]);
  if (!practising) return null;
  const known = who?.list.some((p) => p.user_id === who.me);
  return (
    <aside aria-label="Practice town" className="relative z-20 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-b-3 border-line bg-butter-400 px-3 py-1.5 text-center text-[15px] leading-snug">
      <span><b className="font-medium">Practice town.</b> Pretend villagers, stored only in this browser.</span>
      {who && who.list.length > 0 && <label className="inline-flex items-center gap-2 font-medium"><Glyph name="people" scale={1} />See it as
        <select className="min-h-9 border-3 border-line bg-paper-100 px-1.5 text-base" value={known ? who.me : ''} onChange={async (e) => { const to = e.target.value, m = await import('../data/practice'); if (to === 'new') return void m.newGuest(inside!); m.become(to || null); setWho({ ...who, me: to }); }}>
          {!known && <option value="">a stranger</option>}{who.list.map((p) => <option key={p.user_id} value={p.user_id}>{p.name}</option>)}<option value="new">A new guest…</option></select></label>}
      {!inside && <button type="button" className="min-h-9 underline underline-offset-3" onClick={async () => { const m = await import('../data/practice'); await m.openPractice(); await m.startOver(); }}>Reset the town</button>}
      {liveAvailable && <button type="button" className="min-h-9 underline underline-offset-3" onClick={() => setPractice(false)}>Leave practice</button>}
    </aside>
  );
}
