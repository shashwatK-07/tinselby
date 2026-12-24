import { useState, type ReactNode } from 'react';
import { api } from '../data/api';
import { CURRENCIES, budget, longDate, money, toLocalInput } from '../lib/format';
import { go } from '../lib/router';
import type { ElephantRules, View } from '../lib/types';
import { Button, Field, Glyph, Modal, Parcel, Rule, Sprite, Stepper, Window } from './kit';
import { DEFAULT_RULES, ElephantRulesEditor } from './Rules';
import { say, sayOops } from './Toasts';
import { InviteCard } from './Villagers';

type P = { view: View; reload: () => Promise<void> };

function useAct(reload: () => Promise<void>) {
  const [busy, setBusy] = useState<string | null>(null);
  return { busy, run: async (id: string, f: () => Promise<unknown>, done?: string) => {
    setBusy(id);
    try { await f(); await reload(); if (done) say(done); return true; } catch (e) { sayOops(e); await reload().catch(() => {}); return false; } finally { setBusy(null); }
  } };
}

function Step({ n, state, title, children }: { n: number; state: 'done' | 'now' | 'later'; title: string; children: ReactNode }) {
  return (
    <li className={`grid grid-cols-[38px_1fr] gap-4 ${state === 'later' ? 'opacity-55' : ''}`}>
      <span className="grid h-9 w-9 place-items-center font-pixel text-2xl leading-none shadow-[0_0_0_3px_var(--color-line)]" style={{ background: state === 'done' ? 'var(--color-pine-300)' : state === 'now' ? 'var(--color-butter-400)' : 'var(--color-paper-300)' }}>{state === 'done' ? <Glyph name="check" /> : n}</span>
      <div className="min-w-0 pb-7"><h3 className="pt-1 text-[27px]">{title}</h3><div className="mt-1.5">{children}</div></div>
    </li>
  );
}

function DrawStation({ view, reload }: P) {
  const { busy, run } = useAct(reload);
  const [over, setOver] = useState(false), [handing, setHanding] = useState(false), [typed, setTyped] = useState('');
  const x = view.exchange, players = view.people.filter((p) => p.playing), quiet = players.filter((p) => !p.has_list), d = view.desk!;
  const few = players.length < 3;
  return (
    <Window title="The draw" icon="shuffle" className="sm:col-span-2">
      <ol>
        <Step n={1} state={x.status === 'open' ? 'now' : 'done'} title="Gather everyone">
          <p>{players.length} {players.length === 1 ? 'person is' : 'people are'} taking part{few ? '. You need at least three.' : '.'}</p>
          {x.status === 'open' && quiet.length > 0 && !few && <p className="help mt-1">No wishlist yet from {quiet.map((p) => p.name).join(', ')}. You can draw anyway, and they can add one later.</p>}
        </Step>
        <Step n={2} state={x.status === 'open' ? (few ? 'later' : 'now') : x.status === 'drawn' ? 'now' : 'done'} title="Draw the names">
          <p>{x.status === 'open' ? 'We pair everyone at random, respecting your keep-apart list. Nobody new can join afterwards.' : x.status === 'drawn' ? `All ${d.drawn} names are drawn and sealed. Even you can’t see them. Shuffle as often as you like until you hand them out.` : `${d.drawn} names were drawn.`}</p>
          {x.status !== 'revealed' && <div className="mt-3 flex flex-wrap gap-1"><Button tone={x.status === 'open' ? 'berry' : 'paper'} icon="shuffle" disabled={few} busy={busy === 'draw'} onClick={() => run('draw', () => api.draw(x.id), 'Shuffled, paired and sealed. My flippers are tied.')}>{x.status === 'open' ? 'Draw the names' : 'Shuffle again'}</Button>
            {x.status === 'drawn' && <Button busy={busy === 'undo'} icon="left" onClick={() => run('undo', () => api.resetGame(x.id), 'The names are back in the hat. New guests can join.')}>Back to gathering</Button>}</div>}
        </Step>
        <Step n={3} state={x.status === 'drawn' ? 'now' : x.status === 'revealed' ? 'done' : 'later'} title="Hand out the presents">
          {x.status === 'revealed' ? (
            <><p>{d.opened} of {d.drawn} opened so far.</p><div className="mt-3 flex flex-wrap gap-1" aria-hidden>{Array.from({ length: d.drawn }, (_, i) => <span key={i} className={i < d.opened ? 'opacity-30' : ''}><Parcel wrap={i} scale={2} /></span>)}</div>
              <button type="button" className="link mt-3" onClick={() => setOver(true)}>Something went wrong. Start the draw over</button></>
          ) : <><p>Everyone gets a wrapped present with a name inside. After this the draw is locked.</p>{x.status === 'drawn' && <Button className="mt-3" tone="berry" icon="gift" onClick={() => setHanding(true)}>Hand them out</Button>}</>}
        </Step>
      </ol>
      <Modal open={handing} onClose={() => setHanding(false)} title="Ready to hand them out?" icon="gift">
        <p>Each person will be able to open their present and see who they’re buying for. You won’t be able to shuffle again without starting over.</p>
        <div className="mt-5 flex flex-wrap gap-1"><Button tone="berry" icon="gift" busy={busy === 'reveal'} onClick={async () => { if (await run('reveal', () => api.reveal(x.id), 'Special delivery! Everyone can open their present now.')) setHanding(false); }}>Hand them out</Button><Button onClick={() => setHanding(false)}>Not yet</Button></div>
      </Modal>
      <Modal open={over} onClose={() => { setOver(false); setTyped(''); }} title="Start the draw over?" icon="shuffle">
        <p>Everybody gets somebody new, including people who’ve already opened their present or bought something. Tell them first!</p>
        <div className="mt-4"><Field label={`Type “${x.name}” to confirm`}>{(a) => <input {...a} className="field" value={typed} autoComplete="off" onChange={(e) => setTyped(e.target.value)} />}</Field></div>
        <div className="mt-5"><Button tone="berry" icon="shuffle" disabled={typed.trim() !== x.name} busy={busy === 'over'} onClick={async () => { if (await run('over', () => api.draw(x.id, typed.trim()), 'A fresh draw, sealed again. Hand it out when you’re ready.')) { setOver(false); setTyped(''); } }}>Draw again for everyone</Button></div>
      </Modal>
    </Window>
  );
}

function KeepApart({ view, reload }: P) {
  const { busy, run } = useAct(reload);
  const [a, setA] = useState(''), [b, setB] = useState('');
  const players = view.people.filter((p) => p.playing), n = (id: string) => view.people.find((p) => p.id === id)?.name ?? '?';
  const locked = view.exchange.status !== 'open', list = view.desk!.exclusions;
  return (
    <Window title="Keep apart" icon="people" bar="var(--color-pine-500)">
      <p>Couples, siblings, flatmates. These pairs won’t draw each other, in either direction.</p>
      {list.length > 0 && <ul className="mt-4 grid gap-1.5">{list.map(([p, q]) => <li key={p + q} className="flex items-center gap-2 bg-paper-300 py-0.5 pr-1 pl-3"><span className="flex-1">{n(p)} and {n(q)}</span>{!locked && <button type="button" className="grid h-11 w-11 place-items-center hover:text-berry-700" aria-label={`Let ${n(p)} and ${n(q)} draw each other`} onClick={() => run('x', () => api.setExclusion(view.exchange.id, p, q, false))}><Glyph name="trash" /></button>}</li>)}</ul>}
      {locked ? <p className="help mt-4">The names are drawn, so this list is fixed.</p> : (
        <div className="mt-4 grid gap-2">
          <div className="grid grid-cols-2 gap-2">{([[a, setA, b, 'First person'], [b, setB, a, 'Second person']] as const).map(([v, set, other, label]) => <select key={label} aria-label={label} className="field" value={v} onChange={(e) => set(e.target.value)}><option value="">{label}</option>{players.filter((p) => p.id !== other).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>)}</div>
          <Button small icon="plus" className="justify-self-start" disabled={!a || !b} busy={busy === 'add'} onClick={async () => { if (await run('add', () => api.setExclusion(view.exchange.id, a, b, true))) { setA(''); setB(''); } }}>Keep them apart</Button>
        </div>
      )}
    </Window>
  );
}

function GameStation({ view, reload }: P) {
  const { busy, run } = useAct(reload);
  const [ending, setEnding] = useState(false);
  const x = view.exchange, players = view.people.filter((p) => p.playing), missing = players.filter((p) => !p.has_gift);
  const [rules, setRules] = useState<ElephantRules>({ ...DEFAULT_RULES, ...x.rules });
  const dirty = JSON.stringify(rules) !== JSON.stringify({ ...DEFAULT_RULES, ...x.rules });
  return (
    <Window title="The game" icon="gift" className="sm:col-span-2">
      {x.status === 'open' ? (
        <div className="grid gap-8 md:grid-cols-2">
          <div><h3 className="mb-4 text-[27px]">House rules</h3><ElephantRulesEditor rules={rules} onChange={setRules} />
            {dirty && <div className="mt-4 flex gap-1"><Button small tone="berry" icon="check" busy={busy === 'rules'} onClick={() => run('rules', () => api.edit(x.id, { rules: { ...x.rules, ...rules } }), 'New rules on the board.')}>Save rules</Button><Button small onClick={() => setRules({ ...DEFAULT_RULES, ...x.rules })}>Undo</Button></div>}</div>
          <div><h3 className="mb-3 text-[27px]">Ready to play?</h3>
            <p>{players.length < 2 ? 'You need at least two players.' : missing.length ? `Waiting for a gift from ${missing.map((p) => (p.id === view.me ? 'you' : p.name)).join(', ')}. You can remove anyone who isn’t coming.` : `${players.length} players, ${players.length} gifts. We’ll shuffle the turn order when you start.`}</p>
            <Button className="mt-5" tone="berry" icon="shuffle" disabled={players.length < 2 || missing.length > 0 || dirty} busy={busy === 'start'} onClick={async () => { if (await run('start', () => api.startGame(x.id), 'Roll up, roll up! The table is open.')) go(`/x/${x.id}/table`); }}>Shuffle and start</Button>{dirty && <p className="help mt-2">Save your rule changes first.</p>}</div>
        </div>
      ) : (
        <><p>{x.status === 'finished' ? 'All traded. You can play again with the same gifts and a new turn order.' : 'The game is on. If you need to, you can put everything back and start again.'}</p>
          <Button className="mt-4" icon="shuffle" onClick={() => setEnding(true)}>Put everything back</Button>
          <Modal open={ending} onClose={() => setEnding(false)} title="Put everything back?" icon="shuffle"><p>Every gift goes back on the shelf, wrapped, and the history is wiped. Anyone who saw a gift will still remember it, of course.</p><div className="mt-5 flex flex-wrap gap-1"><Button tone="berry" busy={busy === 'reset'} onClick={async () => { if (await run('reset', () => api.resetGame(x.id), 'All back on the shelf.')) setEnding(false); }}>Put it all back</Button><Button onClick={() => setEnding(false)}>Keep playing</Button></div></Modal></>
      )}
    </Window>
  );
}

function Spending({ view }: { view: View }) {
  const s = view.desk!.spending, x = view.exchange, total = view.people.filter((p) => p.playing).length;
  return (
    <Window title="Spending" icon="star" bar="var(--color-butter-800)">
      <p>The range is <b className="font-medium">{budget(x.budget_min, x.budget_max, x.currency)}</b>.</p>
      {s.count < 3 ? <p className="mt-2 text-mute">Totals appear once three people have noted a cost, so nobody can be singled out. {s.count} so far.</p> : (
        <dl className="mt-4 grid grid-cols-2 gap-3">{([['Average', money(Math.round(s.avg! * 100) / 100, x.currency)], ['In range', `${s.inside} of ${s.count}`], ['Lowest', money(s.low, x.currency)], ['Highest', money(s.high, x.currency)]] as const).map(([k, v]) => <div key={k} className="bg-paper-300 px-3 py-2"><dt className="text-sm text-mute">{k}</dt><dd className="font-pixel text-3xl leading-none">{v}</dd></div>)}</dl>
      )}
      {x.kind === 'santa' && x.status === 'revealed' && <p className="mt-4 flex items-center gap-3"><Parcel wrap={1} scale={2} />{s.wrapped} of {total} gifts wrapped and ready</p>}
    </Window>
  );
}

function Details({ view, reload }: P) {
  const { busy, run } = useAct(reload);
  const x = view.exchange;
  const start = { name: x.name, description: x.description, theme: x.theme, event: toLocalInput(new Date(x.event_at)), by: toLocalInput(new Date(x.register_by)), min: x.budget_min?.toString() ?? '', max: x.budget_max?.toString() ?? '', currency: x.currency, players: x.rules.max_players };
  const [d, setD] = useState(start);
  const [open, setOpen] = useState(false);
  const set = (y: Partial<typeof d>) => setD({ ...d, ...y });
  const num = (s: string) => (s.trim() === '' ? null : Number(s));
  const bad = !d.name.trim() || !d.event || !d.by || d.by > d.event || [d.min, d.max].some((v) => num(v) !== null && !(num(v)! >= 0)) || (num(d.min) !== null && num(d.max) !== null && num(d.min)! > num(d.max)!);
  return (
    <Window title="The invitation" icon="pencil" bar="var(--color-bark-600)">
      <dl className="grid gap-2"><div><dt className="help">Exchange day</dt><dd>{longDate(x.event_at)}</dd></div><div><dt className="help">Replies close</dt><dd>{longDate(x.register_by)}</dd></div><div><dt className="help">Room for</dt><dd>{x.rules.max_players} people</dd></div></dl>
      <Button small icon="pencil" className="mt-4" onClick={() => { setD(start); setOpen(true); }}>Edit details</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Edit the invitation" icon="pencil" bar="var(--color-bark-600)">
        <div className="grid gap-5">
          <Field label="Name">{(a) => <input {...a} className="field" value={d.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} />}</Field>
          <div className="grid gap-5 sm:grid-cols-2"><Field label="Exchange day">{(a) => <input {...a} className="field" type="datetime-local" value={d.event} onChange={(e) => set({ event: e.target.value })} />}</Field><Field label="Reply by">{(a) => <input {...a} className="field" type="datetime-local" value={d.by} onChange={(e) => set({ by: e.target.value })} />}</Field></div>
          <div className="grid grid-cols-3 gap-2"><Field label="Min">{(a) => <input {...a} className="field" inputMode="decimal" value={d.min} onChange={(e) => set({ min: e.target.value })} />}</Field><Field label="Max">{(a) => <input {...a} className="field" inputMode="decimal" value={d.max} onChange={(e) => set({ max: e.target.value })} />}</Field><Field label="Currency">{(a) => <select {...a} className="field" value={d.currency} onChange={(e) => set({ currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>}</Field></div>
          <Field label="Theme" optional>{(a) => <input {...a} className="field" value={d.theme} maxLength={80} onChange={(e) => set({ theme: e.target.value })} />}</Field>
          <Field label="Note to guests" optional>{(a) => <textarea {...a} className="field hand-field" value={d.description} maxLength={500} onChange={(e) => set({ description: e.target.value })} />}</Field>
          <div><p className="mb-1 font-pixel text-[21px]">Room for</p><Stepper label="Most people who can join" value={d.players} min={Math.max(2, view.people.length)} max={x.kind === 'santa' ? 60 : 30} onChange={(players) => set({ players })} /></div>
          {bad && <p role="alert" className="text-sm font-medium text-berry-700">Check the name, that replies close before the day, and that the minimum isn’t above the maximum.</p>}
          <Button tone="berry" icon="check" className="justify-self-start" disabled={bad} busy={busy === 'save'} onClick={async () => { if (await run('save', () => api.edit(x.id, { name: d.name.trim(), description: d.description.trim(), theme: d.theme.trim(), event_at: new Date(d.event).toISOString(), register_by: new Date(d.by).toISOString(), budget_min: num(d.min), budget_max: num(d.max), currency: d.currency, rules: { ...x.rules, max_players: d.players } }), 'Invitation updated.')) setOpen(false); }}>Save</Button>
        </div>
      </Modal>
    </Window>
  );
}

function GuestList({ view, reload }: P) {
  const { busy, run } = useAct(reload);
  const [out, setOut] = useState<string | null>(null);
  const x = view.exchange, who = view.people.find((p) => p.id === out), can = x.status === 'open' || x.status === 'drawn';
  return (
    <Window title="Guest list" icon="people" bar="var(--color-night-500)">
      <ul className="grid gap-1.5">{view.people.map((p) => <li key={p.id} className="flex min-h-12 items-center gap-3 bg-paper-300 pr-1 pl-2"><Sprite name={p.villager} scarf={p.scarf} scale={2} /><span className="min-w-0 flex-1 truncate">{p.name}{!p.playing && <span className="text-mute"> (hosting only)</span>}</span>{!p.is_host && can && <button type="button" className="grid h-11 w-11 place-items-center hover:text-berry-700" aria-label={`Remove ${p.name}`} onClick={() => setOut(p.id)}><Glyph name="trash" /></button>}</li>)}</ul>
      {!can && <p className="help mt-3">Guests can’t be removed now that things are under way.</p>}
      <Modal open={!!who} onClose={() => setOut(null)} title={`Remove ${who?.name}?`} icon="trash"><p>Their wishlist{x.kind === 'elephant' ? ' and gift' : ''} will be deleted.{x.status === 'drawn' ? ' The names go back in the hat, so you’ll need to draw again.' : ''} They can rejoin with the code while replies are open.</p><div className="mt-5 flex flex-wrap gap-1"><Button tone="berry" busy={busy === 'out'} onClick={async () => { await run('out', () => api.leave(x.id, out!), `${who?.name} has been taken off the list.`); setOut(null); }}>Remove</Button><Button onClick={() => setOut(null)}>Cancel</Button></div></Modal>
    </Window>
  );
}

export function Desk({ view, reload }: P) {
  const { busy, run } = useAct(reload);
  const x = view.exchange, [gone, setGone] = useState(false), [typed, setTyped] = useState(''), [swap, setSwap] = useState(false);
  const closing = (
    <Window title="Closing up" icon="trash" bar="var(--color-line)">
      <p>Delete this exchange and everything in it, for everyone. There’s no way back.</p>
      <Button small icon="trash" className="mt-4" onClick={() => setGone(true)}>Delete exchange</Button>
      <Modal open={gone} onClose={() => { setGone(false); setTyped(''); }} title="Delete for good?" icon="trash">
        <Field label={`Type “${x.name}” to confirm`}>{(a) => <input {...a} className="field" value={typed} autoComplete="off" onChange={(e) => setTyped(e.target.value)} />}</Field>
        <Button className="mt-5" tone="berry" icon="trash" disabled={typed.trim() !== x.name} busy={busy === 'gone'} onClick={async () => { try { await api.destroy(x.id); say('Swept away with the snow.'); go('/'); } catch (e) { sayOops(e); } }}>Delete everything</Button>
      </Modal>
    </Window>
  );
  return (
    <div className="grid items-start gap-5 lg:grid-cols-3">
      <div className="grid items-start gap-5 sm:grid-cols-2 lg:col-span-2">
        {x.kind === 'santa' ? <DrawStation view={view} reload={reload} /> : <GameStation view={view} reload={reload} />}
        {x.kind === 'santa' && <KeepApart view={view} reload={reload} />}
        <GuestList view={view} reload={reload} />
        <Details view={view} reload={reload} />
        {closing}
      </div>
      <div className="grid gap-5">
      <Window title="Invite people" icon="key" bar="var(--color-pine-500)">
        <InviteCard view={view} /><Rule className="my-5" />
        {x.status === 'open' ? <button type="button" className="link" onClick={() => setSwap(true)}>Code got out? Make a new one</button> : <p className="help">New guests can’t join at the moment.</p>}
        <Modal open={swap} onClose={() => setSwap(false)} title="Make a new code?" icon="key"><p>The old code and link stop working at once. People who’ve already joined stay in.</p><div className="mt-5 flex gap-1"><Button tone="berry" busy={busy === 'code'} onClick={async () => { if (await run('code', () => api.newCode(x.id), 'New code, old one melted.')) setSwap(false); }}>Make a new code</Button><Button onClick={() => setSwap(false)}>Cancel</Button></div></Modal>
      </Window>
      <Spending view={view} />
      </div>
    </div>
  );
}
