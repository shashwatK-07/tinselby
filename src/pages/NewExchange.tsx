import { useState, type FormEvent, type ReactNode } from 'react';
import { api } from '../data/api';
import { CURRENCIES, budget, longDate, toLocalInput } from '../lib/format';
import { go } from '../lib/router';
import type { Kind, Profile } from '../lib/types';
import { Stage } from '../pixel/Stage';
import { paintVillage, villageSurface } from '../pixel/scenes/village';
import { ProfileFields, blankProfile, validEmail } from '../ui/ProfileForm';
import { DEFAULT_RULES, ElephantRulesEditor } from '../ui/Rules';
import { Button, Field, Glyph, Rule, Sprite, Stepper, Toggle } from '../ui/kit';
import { Footer, Header, Wall } from '../ui/Shell';
import { say, sayOops } from '../ui/Toasts';

export function Doorstep({ children }: { children?: ReactNode }) {
  return (
    <div className="relative">
      <Stage className="h-[250px] sm:h-[330px]" surface={villageSurface} label="The village at dusk, snow falling." scale={(w) => (w < 640 ? 2 : 3)} paint={(c, f) => paintVillage(c, f)}>{children}</Stage>
      <Header over />
    </div>
  );
}

const inDays = (d: number, hour: number) => { const t = new Date(); t.setDate(t.getDate() + d); t.setHours(hour, 0, 0, 0); return toLocalInput(t); };

export default function NewExchange({ kind: first }: { kind?: string }) {
  const [kind, setKind] = useState<Kind>(first === 'elephant' ? 'elephant' : 'santa');
  const [x, setX] = useState({ name: '', description: '', theme: '', event: inDays(14, 19), by: inDays(7, 23), min: '15', max: '30', currency: guessCurrency(), players: 20 });
  const [rules, setRules] = useState(DEFAULT_RULES);
  const [me, setMe] = useState<Profile>(blankProfile);
  const [plays, setPlays] = useState(true);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (y: Partial<typeof x>) => setX({ ...x, ...y });
  const num = (s: string) => (s.trim() === '' ? null : Number(s));
  const min = num(x.min), max = num(x.max);
  const bad = {
    name: !x.name.trim() ? 'Every invitation needs a title.' : null,
    event: !x.event || new Date(x.event).getTime() < Date.now() ? 'Pick a date that hasn’t happened yet.' : null,
    by: !x.by || new Date(x.by).getTime() < Date.now() ? 'Guests need some time to reply.' : x.event && x.by > x.event ? 'Replies should close before the exchange itself.' : null,
    money: (min !== null && !(min >= 0)) || (max !== null && !(max >= 0)) ? 'Use plain numbers for the budget.' : min !== null && max !== null && min > max ? 'The minimum is higher than the maximum.' : null,
  };
  const ok = !Object.values(bad).some(Boolean) && !!me.name.trim() && validEmail(me.email.trim());

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setTried(true);
    if (!ok) {
      sayOops('A few lines on the invitation still need filling in.');
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid=true]')?.focus());
      return;
    }
    setBusy(true);
    try {
      const id = await api.create({
        kind, name: x.name.trim(), description: x.description.trim(), theme: x.theme.trim(), host_name: me.name.trim(), currency: x.currency,
        event_at: new Date(x.event).toISOString(), register_by: new Date(x.by).toISOString(), budget_min: min, budget_max: max,
        rules: { max_players: x.players, ...(kind === 'elephant' ? rules : {}) }, host: { ...me, name: me.name.trim(), blurb: me.blurb.trim(), email: me.email.trim() }, host_plays: plays,
      });
      say('Your invitation is ready! Share the code and the villagers will come.', kind === 'santa' ? 'postmaster' : 'elephant');
      go(`/x/${id}/invite`);
    } catch (err) { sayOops(err); } finally { setBusy(false); }
  };
  const err = (k: keyof typeof bad) => (tried ? bad[k] : null);
  const santa = kind === 'santa';

  return (
    <Wall place="town" title="New exchange">
      <Doorstep />
      <main className="mx-auto w-full max-w-3xl px-3 sm:px-6">
        <form onSubmit={submit} noValidate className="relative z-10 -mt-16 sm:-mt-24">
          <div className="pix p-2.5 sm:p-3" style={{ ['--fill' as string]: santa ? 'repeating-linear-gradient(135deg, var(--color-berry-600) 0 12px, var(--color-paper-100) 12px 24px)' : 'repeating-linear-gradient(135deg, var(--color-night-700) 0 12px, var(--color-butter-400) 12px 24px)', ['--cast' as string]: '0 24px 36px -14px rgb(21 30 42 / 0.5)' }}>
            <div className="bg-paper-200 px-5 py-8 shadow-[0_0_0_3px_var(--color-line)] sm:px-10 sm:py-10">
              <div className="text-center">
                <Sprite name={santa ? 'postmaster' : 'elephant'} scale={3} idle />
                <h1 className="mt-3 text-[44px] sm:text-[56px]">You’re inviting everyone</h1>
                <p className="mt-2 text-mute">Fill in the card. You can change almost all of it later.</p>
              </div>

              <fieldset className="mt-8">
                <legend className="label">What are we playing?</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(['santa', 'elephant'] as const).map((k) => (
                    <label key={k} className="pix flex items-center gap-4 p-3.5 has-focus-visible:outline-3 has-focus-visible:outline-butter-600" style={{ ['--fill' as string]: kind === k ? (k === 'santa' ? 'var(--color-pine-700)' : 'var(--color-night-700)') : 'var(--color-paper-100)', ['--edge' as string]: kind === k ? 'var(--color-line)' : 'var(--color-bark-200)', color: kind === k ? 'var(--color-paper-100)' : undefined }}>
                      <input type="radio" name="kind" className="sr-only" checked={kind === k} onChange={() => setKind(k)} />
                      <span className="grid w-12 shrink-0 place-items-center"><Sprite name={k === 'santa' ? 'envelope' : 'crown'} scale={k === 'santa' ? 3 : 4} /></span>
                      <span className="min-w-0"><span className="block font-pixel text-[26px] leading-none">{k === 'santa' ? 'Secret Santa' : 'White Elephant'}</span>
                        <span className="mt-1 block text-sm opacity-85">{k === 'santa' ? 'One person each, in secret' : 'Open, steal, repeat'}</span></span>
                      {kind === k && <Glyph name="check" className="ml-auto" />}
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="mt-6 grid gap-6">
                <Field label="Together for" error={err('name')}>{(a) => <input {...a} className="field font-pixel text-[26px]!" value={x.name} maxLength={60} placeholder={santa ? 'Maple Street Secret Santa' : 'The Office Trunk Show'} onChange={(e) => set({ name: e.target.value })} />}</Field>
                <div className="grid gap-6 sm:grid-cols-2">
                  <Field label="Exchange day" error={err('event')} help={!bad.event ? longDate(new Date(x.event).toISOString()) : undefined}>{(a) => <input {...a} type="datetime-local" className="field" value={x.event} onChange={(e) => set({ event: e.target.value })} />}</Field>
                  <Field label="Reply by" error={err('by')} help="Nobody new can join after this.">{(a) => <input {...a} type="datetime-local" className="field" value={x.by} onChange={(e) => set({ by: e.target.value })} />}</Field>
                </div>
                <div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_130px] sm:gap-6">
                    <Field label="Spend at least">{(a) => <input {...a} className="field" inputMode="decimal" value={x.min} aria-invalid={!!err('money') || undefined} onChange={(e) => set({ min: e.target.value })} />}</Field>
                    <Field label="And at most">{(a) => <input {...a} className="field" inputMode="decimal" value={x.max} aria-invalid={!!err('money') || undefined} onChange={(e) => set({ max: e.target.value })} />}</Field>
                    <div className="col-span-2 sm:col-span-1"><Field label="Currency">{(a) => <select {...a} className="field" value={x.currency} onChange={(e) => set({ currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>}</Field></div>
                  </div>
                  <p className={`mt-1.5 text-sm ${err('money') ? 'font-medium text-berry-700' : 'help'}`} role={err('money') ? 'alert' : undefined}>{bad.money ?? `Guests will see “${budget(min, max, x.currency)}”. Leave either blank if you don’t mind.`}</p>
                </div>
                <Field label="Theme" optional>{(a) => <input {...a} className="field" value={x.theme} maxLength={80} placeholder="Handmade or secondhand" onChange={(e) => set({ theme: e.target.value })} />}</Field>
                <Field label="A note to your guests" optional>{(a) => <textarea {...a} className="field hand-field" value={x.description} maxLength={500} placeholder="Mulled something, mince pies, and strictly no socks." onChange={(e) => set({ description: e.target.value })} />}</Field>
              </div>

              <Rule className="my-8" />
              <h2 className="mb-5 text-[32px]">House rules</h2>
              <div className="grid gap-5">
                <div><p className="mb-1 font-pixel text-[21px]">Room for</p><Stepper label="Most people who can join" value={x.players} min={santa ? 3 : 2} max={santa ? 60 : 30} onChange={(players) => set({ players })} /></div>
                {!santa && <ElephantRulesEditor rules={rules} onChange={setRules} />}
                {santa && <p className="help max-w-lg">You can keep couples or siblings from drawing each other once everyone has joined. It’s on the host’s desk.</p>}
              </div>

              <Rule className="my-8" />
              <h2 className="mb-5 text-[32px]">Signed, your host</h2>
              <ProfileFields value={me} onChange={setMe} tried={tried} />
              <div className="mt-6"><Toggle on={plays} onChange={setPlays} label="I’m taking part too" help={plays ? 'You’ll give and receive like everyone else.' : 'You’ll organise without giving or receiving a gift.'} /></div>
              <div className="mt-9 text-center"><Button type="submit" tone="berry" icon="heart" busy={busy}>Seal the invitation</Button></div>
            </div>
          </div>
        </form>
      </main>
      <Footer />
    </Wall>
  );
}

function guessCurrency() {
  const region = navigator.language.split('-')[1]?.toUpperCase() ?? '';
  const map: Record<string, string> = { US: 'USD', GB: 'GBP', IN: 'INR', CA: 'CAD', AU: 'AUD', NZ: 'NZD', SG: 'SGD', JP: 'JPY', CH: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', ZA: 'ZAR', BR: 'BRL', MX: 'MXN', AE: 'AED', DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', IE: 'EUR', BE: 'EUR', AT: 'EUR', PT: 'EUR', FI: 'EUR' };
  return map[region] ?? 'USD';
}
