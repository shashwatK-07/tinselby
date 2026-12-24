import { useRef, useState, type FormEvent } from 'react';
import { api } from '../data/api';
import { CATEGORIES } from '../data/categories';
import { pixelate } from '../lib/pixelate';
import type { GiftDraft, Vibe, View } from '../lib/types';
import { WRAPS } from '../pixel/draw';
import type { CategoryIcon } from '../pixel/sprites';
import { BudgetTrack } from './Budget';
import { Button, Field, Parcel, Sprite, Window } from './kit';
import { say, sayOops } from './Toasts';

export const VIBES: { id: Vibe; name: string; note: string }[] = [
  { id: 'funny', name: 'Funny', note: 'Mostly for the faces' }, { id: 'practical', name: 'Practical', note: 'Somebody will use it' }, { id: 'desirable', name: 'Desirable', note: 'Fights will break out' },
];

export function GiftEditor({ view, onSaved }: { view: View; onSaved: () => Promise<void> | void }) {
  const mine = view.gifts.find((g) => g.mine);
  const x = view.exchange, locked = x.status !== 'open';
  const [g, setG] = useState<GiftDraft>(() => mine?.detail
    ? { ...mine.detail, hint: mine.hint, wrap: mine.wrap }
    : { name: '', description: '', hint: '', category: 'misc', value: null, vibe: null, image: null, wrap: Math.floor(Math.random() * WRAPS.length) });
  const [value, setValue] = useState(g.value?.toString() ?? '');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const set = (y: Partial<GiftDraft>) => setG((o) => ({ ...o, ...y }));
  const amount = value.trim() === '' ? null : Number(value);
  const badValue = amount !== null && !(amount >= 0 && amount < 1e6);

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setTried(true);
    if (!g.name.trim() || badValue) return;
    setBusy(true);
    try {
      await api.saveGift(x.id, { ...g, name: g.name.trim(), description: g.description.trim(), hint: g.hint.trim(), value: amount });
      await onSaved(); say('Splendid. It’s on the shelf, and I haven’t shaken it. Much.', 'elephant');
    } catch (err) { sayOops(err, 'elephant'); } finally { setBusy(false); }
  };

  if (locked) return mine?.detail
    ? <Window title="What you brought" icon="gift" bar="var(--color-night-700)"><div className="flex flex-wrap items-center gap-6">{mine.detail.image ? <img src={mine.detail.image} alt="" width={96} height={96} style={{ imageRendering: 'pixelated' }} /> : <Parcel wrap={mine.wrap} scale={6} />}<div className="min-w-0 flex-1"><h3 className="text-3xl">{mine.detail.name}</h3><p className="mt-1 text-mute">{mine.detail.description}</p><p className="help mt-3">The game has started, so gifts are sealed. No swapping it for something worse.</p></div></div></Window>
    : <Window title="What you brought" icon="gift" bar="var(--color-night-700)"><p>You didn’t bring a gift to this one.</p></Window>;

  return (
    <form onSubmit={submit} noValidate>
      <Window title={mine ? 'Your gift' : 'What are you bringing?'} icon="gift" bar="var(--color-night-700)">
        <div className="grid gap-7 lg:grid-cols-[1fr_250px]">
          <div className="grid content-start gap-5">
            <Field label="The gift" error={tried && !g.name.trim() ? 'It needs a name, even a silly one.' : null} help={x.rules.wrapped ? 'Only you can see this until someone opens it.' : 'Everyone in the exchange can see this.'}>
              {(a) => <input {...a} className="field" value={g.name} maxLength={80} placeholder="A ceramic goose" onChange={(e) => set({ name: e.target.value })} />}</Field>
            <Field label="Tell us about it" optional>{(a) => <textarea {...a} className="field" value={g.description} maxLength={300} placeholder="Stares at you. Holds umbrellas." onChange={(e) => set({ description: e.target.value })} />}</Field>
            {x.rules.wrapped && <Field label="Hint on the tag" optional help="Everyone can read this while it’s still wrapped.">{(a) => <input {...a} className="field hand-field" value={g.hint} maxLength={60} placeholder="It hums if you shake it" onChange={(e) => set({ hint: e.target.value })} />}</Field>}
            <Field label="Kind of gift">{(a) => <span className="flex items-center gap-3"><Sprite name={g.category} scale={3} /><select {...a} className="field" value={g.category} onChange={(e) => set({ category: e.target.value as CategoryIcon })}>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></span>}</Field>
            <fieldset><legend className="label">It’s mostly… <span className="ml-1 text-[17px] text-mute">optional</span></legend>
              <div className="grid gap-1 sm:grid-cols-3">{VIBES.map((v) => (
                <button key={v.id} type="button" aria-pressed={g.vibe === v.id} onClick={() => set({ vibe: g.vibe === v.id ? null : v.id })} className="pix px-3 py-2.5 text-left" style={{ ['--fill' as string]: g.vibe === v.id ? 'var(--color-butter-400)' : 'var(--color-paper-100)', ['--edge' as string]: g.vibe === v.id ? 'var(--color-line)' : 'var(--color-bark-200)' }}>
                  <span className="block font-pixel text-[21px] leading-none">{v.name}</span><span className="mt-1 block text-sm text-mute">{v.note}</span></button>))}</div>
            </fieldset>
            <div>
              <Field label={`Roughly what it cost (${x.currency})`} optional error={badValue ? 'Use a plain number.' : null} help={x.rules.wrapped ? 'Shown when the gift is opened.' : 'Everyone can see this.'}>{(a) => <input {...a} className="field max-w-44" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} />}</Field>
              <div className="mt-3 max-w-md px-3"><BudgetTrack amount={badValue ? null : amount} x={x} /></div>
            </div>
          </div>
          <div className="grid content-start gap-6">
            <div className="grid place-items-center bg-night-700 p-5 shadow-[0_0_0_3px_var(--color-line)]">
              <Parcel wrap={g.wrap} scale={9} label="Your wrapped gift" />
            </div>
            <fieldset><legend className="label">Wrapping paper</legend><div className="grid grid-cols-4 gap-1">
              {WRAPS.map((w, i) => <button key={w.name} type="button" aria-label={w.name} aria-pressed={g.wrap === i} onClick={() => set({ wrap: i })} className="pix wiggle-hover grid min-h-12 place-items-center" style={{ ['--fill' as string]: g.wrap === i ? 'var(--color-butter-400)' : 'var(--color-paper-100)', ['--edge' as string]: g.wrap === i ? 'var(--color-line)' : 'var(--color-bark-200)' }}><Parcel wrap={i} scale={2} /></button>)}
            </div></fieldset>
            <div>
              <p className="label">Picture <span className="ml-1 text-[17px] text-mute">optional</span></p>
              <div className="flex items-center gap-3">
                {g.image && <img src={g.image} alt="Your gift, in pixels" width={96} height={96} className="shadow-[0_0_0_3px_var(--color-line)]" style={{ imageRendering: 'pixelated' }} />}
                <div><Button small icon="up" onClick={() => file.current?.click()}>{g.image ? 'Change' : 'Add a photo'}</Button>{g.image && <button type="button" className="link block" onClick={() => set({ image: null })}>Remove</button>}</div>
              </div>
              <p className="help mt-2">We redraw it as pixel art on your device. The photo itself is never uploaded.</p>
              <input ref={file} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label="Choose a photo of your gift" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) try { set({ image: await pixelate(f) }); } catch (err) { sayOops(err, 'elephant'); } }} />
            </div>
          </div>
        </div>
        <div className="mt-7"><Button type="submit" tone="berry" icon="check" busy={busy}>{mine ? 'Save changes' : 'Put it on the shelf'}</Button></div>
      </Window>
    </form>
  );
}
