import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../data/api';
import { CATEGORIES, categoryShort } from '../data/categories';
import type { Limits, SectionData, SectionName, Tastes, View, Visibility, Wishes } from '../lib/types';
import type { CategoryIcon } from '../pixel/sprites';
import { Button, Field, Glyph, Sprite, TagInput, Window } from './kit';
import { say, sayOops } from './Toasts';
import { section, visibilityText } from './Wishlist';

type Draft = { [K in SectionName]: { data: SectionData[K]; visibility: Visibility; from: string } };
const EMPTY: { tastes: Tastes; wishes: Wishes; limits: Limits } = {
  tastes: { categories: [], interests: [], colors: [], brands: [] }, wishes: { items: [] }, limits: { dislikes: [], owned: [] },
};

function draftFrom(view: View): Draft {
  const usual: Visibility = view.exchange.kind === 'santa' ? 'santa' : 'me';
  const get = <K extends SectionName>(k: K, first: Visibility) => {
    const s = section(view.sections, view.me, k);
    return { data: (s?.data ?? EMPTY[k]) as SectionData[K], visibility: s?.visibility ?? first, from: s?.visible_from ? localDay(s.visible_from) : '' };
  };
  return { tastes: get('tastes', view.exchange.kind === 'santa' ? 'everyone' : 'me'), wishes: get('wishes', usual), limits: get('limits', usual) };
}
const localDay = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function WhoSees({ kind, value, from, onChange }: { kind: View['exchange']['kind']; value: Visibility; from: string; onChange: (v: Visibility, from: string) => void }) {
  const options: [Visibility, string][] = kind === 'santa'
    ? [['everyone', 'Everyone in the exchange'], ['santa', 'Only my Secret Santa'], ['host', 'Only the host'], ['date', 'Sealed until a date']]
    : [['me', 'Only me'], ['everyone', 'Everyone in the exchange'], ['host', 'Only the host'], ['date', 'Sealed until a date']];
  return (
    <div className="mt-6 bg-paper-300 p-4">
      <Field label="Who can read this?" help={visibilityText(value, from ? `${from}T00:00` : null, kind)}>
        {(a) => (
          <span className="flex flex-wrap items-center gap-2">
            <Glyph name={value === 'everyone' ? 'eye' : value === 'date' ? 'clock' : 'lock'} scale={2} className="text-bark-600" />
            <select {...a} className="field w-auto! min-w-0 flex-1" value={value} onChange={(e) => onChange(e.target.value as Visibility, from)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            {value === 'date' && <input type="date" aria-label="Unseal on" className="field w-auto! flex-1" value={from} onChange={(e) => onChange(value, e.target.value)} />}
          </span>
        )}
      </Field>
    </div>
  );
}

function CategoryPicker({ value, onChange }: { value: CategoryIcon[]; onChange: (v: CategoryIcon[]) => void }) {
  const [q, setQ] = useState('');
  const shown = CATEGORIES.filter((c) => `${c.name} ${c.short}`.toLowerCase().includes(q.trim().toLowerCase()));
  const move = (i: number, by: number) => { const n = [...value]; const [x] = n.splice(i, 1); n.splice(i + by, 0, x); onChange(n); };
  return (
    <div>
      <Field label="Kinds of gifts I like" help={value.length ? undefined : 'Choose as many as you like. The first one you pick counts most.'}>
        {(a) => <span className="relative block"><input {...a} type="search" className="field pl-11!" placeholder="Search categories" value={q} onChange={(e) => setQ(e.target.value)} /><Glyph name="search" className="absolute top-[13px] left-[13px] text-bark-600" /></span>}
      </Field>
      <div className="mt-2 grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-4">
        {shown.map((c) => {
          const rank = value.indexOf(c.id), on = rank >= 0;
          return (
            <button type="button" key={c.id} aria-pressed={on} title={c.name} onClick={() => onChange(on ? value.filter((v) => v !== c.id) : [...value, c.id])}
              className="pix wiggle-hover flex min-h-13 min-w-0 items-center gap-2.5 px-2.5 py-1.5 text-left font-pixel text-[19px] leading-none" style={{ ['--fill' as string]: on ? 'var(--color-pine-300)' : 'var(--color-paper-100)', ['--edge' as string]: on ? 'var(--color-line)' : 'var(--color-bark-200)' }}>
              <Sprite name={c.id} scale={2} /><span className="min-w-0 flex-1">{c.short}</span>{on && <span className="grid h-6 min-w-6 place-items-center bg-pine-700 text-lg text-paper-100">{rank + 1}</span>}
            </button>
          );
        })}
        {!shown.length && <p className="col-span-full py-3 text-mute">Nothing by that name. Add it as a hobby or a wish below instead.</p>}
      </div>
      {value.length > 1 && (
        <div className="mt-4">
          <p className="mb-1 font-pixel text-[21px]">In order of love</p>
          <ol className="grid gap-1.5">
            {value.map((id, i) => (
              <li key={id} className="flex items-center gap-2 bg-paper-300 py-0.5 pr-1 pl-3"><span className="w-5 font-pixel text-xl text-mute">{i + 1}</span><Sprite name={id} scale={2} /><span className="flex-1">{categoryShort(id)}</span>
                <button type="button" className="grid h-11 w-11 place-items-center disabled:opacity-25" disabled={i === 0} aria-label={`Move ${categoryShort(id)} up`} onClick={() => move(i, -1)}><Glyph name="up" /></button>
                <button type="button" className="grid h-11 w-11 place-items-center disabled:opacity-25" disabled={i === value.length - 1} aria-label={`Move ${categoryShort(id)} down`} onClick={() => move(i, 1)}><Glyph name="down" /></button></li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

const PROMPTS = ['A nice insulated coffee mug', 'The Hobbit, illustrated edition', 'A mechanical keyboard wrist rest', 'Something related to Formula 1'];
const badLink = (l: string) => l.trim() !== '' && !/^(https?:\/\/)?[^\s/.]+\.[^\s]+$/i.test(l.trim());
const fixLink = (l: string) => (l.trim() && !/^https?:\/\//i.test(l.trim()) ? `https://${l.trim()}` : l.trim());

function WishRows({ value, onChange }: { value: Wishes['items']; onChange: (v: Wishes['items']) => void }) {
  const rows = value.length ? value : [{ title: '', link: '', note: '' }];
  const set = (i: number, x: Partial<Wishes['items'][0]>) => onChange(rows.map((r, j) => (i === j ? { ...r, ...x } : r)));
  return (
    <ol className="grid gap-4">
      {rows.map((r, i) => (
        <li key={i} className="grid gap-2 border-b-3 border-dotted border-bark-200 pb-4 last:border-0 last:pb-0">
          <div className="flex items-start gap-2">
            <input className="field hand-field min-w-0 flex-1" aria-label={`Wish ${i + 1}`} value={r.title} maxLength={120} placeholder={PROMPTS[i % PROMPTS.length]} onChange={(e) => set(i, { title: e.target.value })} />
            <button type="button" className="grid h-11 w-10 place-items-center text-mute hover:text-berry-700" aria-label={`Remove wish ${i + 1}`} onClick={() => onChange(rows.filter((_, j) => j !== i))}><Glyph name="trash" /></button>
          </div>
          {r.title.trim() && (
            <div className="grid gap-2 sm:grid-cols-2">
              <input className="field" aria-label={`Details for wish ${i + 1}`} value={r.note} maxLength={160} placeholder="Size, colour, edition…" onChange={(e) => set(i, { note: e.target.value })} />
              <span><input className="field" aria-label={`Link for wish ${i + 1}`} aria-invalid={badLink(r.link) || undefined} value={r.link} inputMode="url" maxLength={500} placeholder="Link, if you have one" onChange={(e) => set(i, { link: e.target.value })} />
                {badLink(r.link) && <span className="mt-1 block text-sm text-berry-700">That doesn’t look like a web address.</span>}</span>
            </div>
          )}
        </li>
      ))}
      {rows.length < 20 && <li><Button small icon="plus" onClick={() => onChange([...rows, { title: '', link: '', note: '' }])}>Another wish</Button></li>}
    </ol>
  );
}

export function ListEditor({ view, onSaved }: { view: View; onSaved: () => Promise<void> | void }) {
  const kind = view.exchange.kind;
  const saved = useMemo(() => draftFrom(view), [view]);
  const [d, setD] = useState(saved);
  const [busy, setBusy] = useState(false);
  const clean = (x: Draft): Draft => ({ ...x, wishes: { ...x.wishes, data: { items: x.wishes.data.items.filter((w) => w.title.trim()).map((w) => ({ title: w.title.trim(), note: w.note.trim(), link: fixLink(w.link) })) } } });
  const changed = (Object.keys(d) as SectionName[]).filter((k) => JSON.stringify(clean(d)[k]) !== JSON.stringify(clean(saved)[k]));
  const dirty = changed.length > 0;
  const set = <K extends SectionName>(k: K, x: Partial<Draft[K]>) => setD((o) => ({ ...o, [k]: { ...o[k], ...x } }));

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const save = async () => {
    const c = clean(d);
    if (c.wishes.data.items.some((w) => badLink(w.link))) return sayOops('One of your links looks broken. Fix it or leave it out.');
    if (changed.some((k) => c[k].visibility === 'date' && !c[k].from)) return sayOops('Pick the day your list should be unsealed.');
    setBusy(true);
    try {
      for (const k of changed) await api.saveSection(view.exchange.id, k, c[k].data, c[k].visibility, c[k].visibility === 'date' ? new Date(`${c[k].from}T00:00`).toISOString() : null);
      setD(c); await onSaved();
      say(kind === 'santa' ? 'Posted! Your list is safe with me.' : 'Noted! I’ll nudge you when something suits you.', kind === 'santa' ? 'postmaster' : 'elephant');
    } catch (e) { sayOops(e); } finally { setBusy(false); }
  };
  const who = (k: SectionName): ReactNode => <WhoSees kind={kind} value={d[k].visibility} from={d[k].from} onChange={(visibility, from) => set(k, { visibility, from } as never)} />;
  const t = d.tastes.data, l = d.limits.data;

  return (
    <div className="grid gap-5 pb-24">
      <Window title="Things I love" icon="heart" bar="var(--color-pine-500)">
        <CategoryPicker value={t.categories} onChange={(categories) => set('tastes', { data: { ...t, categories } })} />
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Hobbies and interests">{(a) => <TagInput {...a} tone="var(--color-pine-100)" values={t.interests} placeholder="Bouldering, crosswords…" onChange={(interests) => set('tastes', { data: { ...t, interests } })} />}</Field></div>
          <Field label="Favourite colours" optional>{(a) => <TagInput {...a} tone="var(--color-night-100)" values={t.colors} placeholder="Forest green" onChange={(colors) => set('tastes', { data: { ...t, colors } })} />}</Field>
          <Field label="Favourite brands" optional>{(a) => <TagInput {...a} tone="var(--color-paper-400)" values={t.brands} placeholder="Moleskine" onChange={(brands) => set('tastes', { data: { ...t, brands } })} />}</Field>
        </div>
        {who('tastes')}
      </Window>
      <Window title="Wishes" icon="star">
        <p className="mb-4 text-mute">{kind === 'santa' ? 'Specific things you’d be delighted to unwrap. Your Santa is free to improvise.' : 'We’ll point out parcels that sound like these.'}</p>
        <WishRows value={d.wishes.data.items} onChange={(items) => set('wishes', { data: { items } })} />
        {who('wishes')}
      </Window>
      <Window title="Please, no" icon="hand" bar="var(--color-bark-600)">
        <div className="grid gap-5">
          <Field label="Things I don’t want" help="Allergies, dislikes, or anything you’re trying to avoid.">{(a) => <TagInput {...a} tone="var(--color-berry-100)" values={l.dislikes} placeholder="Scented candles, nuts…" onChange={(dislikes) => set('limits', { data: { ...l, dislikes } })} />}</Field>
          <Field label="Things I already own" optional>{(a) => <TagInput {...a} tone="var(--color-paper-400)" values={l.owned} placeholder="A French press" onChange={(owned) => set('limits', { data: { ...l, owned } })} />}</Field>
        </div>
        {who('limits')}
      </Window>
      {dirty && (
        <div className="sticky bottom-[calc(84px+env(safe-area-inset-bottom))] z-20 md:bottom-5">
          <div className="pix drop-in mx-auto flex max-w-xl flex-wrap items-center justify-between gap-2 py-2 pr-2 pl-5" style={{ ['--fill' as string]: 'var(--color-butter-400)', ['--cast' as string]: '0 16px 26px -8px rgb(21 30 42 / 0.55)' }}>
            <p className="font-pixel text-[22px] leading-tight">Your list has unsaved changes</p>
            <span className="flex"><Button small onClick={() => setD(saved)}>Undo</Button><Button small tone="berry" icon="check" busy={busy} onClick={save}>Save</Button></span>
          </div>
        </div>
      )}
    </div>
  );
}
