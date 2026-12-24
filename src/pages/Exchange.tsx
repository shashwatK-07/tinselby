import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../data/api';
import { budget, longDate } from '../lib/format';
import { go } from '../lib/router';
import type { Stage as GiftStage, View } from '../lib/types';
import type { GlyphName } from '../pixel/sprites';
import { Stage } from '../pixel/Stage';
import { paintPostOffice, paintTradingPost, type Guest } from '../pixel/scenes/rooms';
import { BudgetTrack } from '../ui/Budget';
import { Desk } from '../ui/Desk';
import { GiftEditor } from '../ui/GiftEditor';
import { Button, Empty, Field, Glyph, LinkButton, Loading, Modal, Parcel, Sprite, Tag, TownClock, Window } from '../ui/kit';
import { ListEditor } from '../ui/ListEditor';
import { Reveal } from '../ui/Reveal';
import { Footer, Header, Wall } from '../ui/Shell';
import { Shelf, TradingTable, describeMove } from '../ui/Table';
import { say, sayOops } from '../ui/Toasts';
import { Ice } from '../ui/Frost';
import { InviteCard, Villagers } from '../ui/Villagers';
import { Wishlist } from '../ui/Wishlist';

const roomScale = (w: number) => (w < 640 ? 2 : 3);

export default function Exchange({ id, tab }: { id: string; tab?: string }) {
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Replies can arrive out of order on a slow connection; only a newer one may replace what's shown.
  const asked = useRef(0), shown = useRef(0);
  const reload = useCallback(async () => {
    const n = ++asked.current, v = await api.view(id);
    if (n < shown.current) return;
    shown.current = n; setView(v); setError(null);
  }, [id]);
  useEffect(() => {
    setView(null);
    shown.current = asked.current + 1; // ignore anything still in flight for another exchange
    const pull = () => reload().catch((e) => setError(e.message));
    void pull();
    return api.watch(id, pull);
  }, [id, reload]);

  // Tell people what just happened at the table, if someone else did it.
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (!view) return;
    const m = view.moves.at(-1), was = last.current;
    last.current = m?.id ?? 0;
    if (was === null || !m || m.id <= was || m.actor_id === view.me) return;
    if (m.from_id === view.me) say(`${describeMove(m, view)}! The cheek.`, 'elephant');
    else if (view.game?.active_id === view.me) say(`${describeMove(m, view)}. You’re up!`, 'elephant');
  }, [view]);

  if (error && !view) return (
    <Wall place="town"><div className="bg-night-800"><Header /></div><main className="mx-auto w-full max-w-xl px-3 pt-10"><Window title="Lost in the snow" icon="search"><Empty sprite={<Sprite name="snowman" scale={5} idle />} title="We can’t find that exchange">{error}</Empty><div className="flex flex-wrap justify-center"><LinkButton href="#/join" tone="berry" icon="key">Enter a code</LinkButton><LinkButton href="#/">Back to town</LinkButton></div></Window></main></Wall>
  );
  if (!view) return <Wall place="trade"><Header /><Loading dark>Finding your exchange…</Loading></Wall>;
  return <Room key={view.me} view={view} reload={reload} tab={tab} />;
}

type Tab = { id: string; name: string; icon: GlyphName };

function Room({ view, reload, tab }: { view: View; reload: () => Promise<void>; tab?: string }) {
  const x = view.exchange, santa = x.kind === 'santa', me = view.people.find((p) => p.id === view.me)!;
  const tabs: Tab[] = [
    ...(santa ? (me.playing ? [{ id: 'present', name: 'My present', icon: 'gift' as const }] : []) : [{ id: 'table', name: 'The table', icon: 'gift' as const }]),
    ...(!santa && me.playing ? [{ id: 'gift', name: 'My gift', icon: 'heart' as const }] : []),
    ...(me.playing ? [{ id: 'list', name: 'My list', icon: 'star' as const }] : []),
    { id: 'village', name: 'Villagers', icon: 'people' },
    ...(view.is_host ? [{ id: 'desk', name: 'Host desk', icon: 'crown' as never }] : []),
  ];
  const here = tabs.some((t) => t.id === tab) ? tab! : tabs[0].id;
  const guests: Guest[] = useMemo(() => view.people.map((p) => ({ villager: p.villager, scarf: p.scarf, hop: view.game?.active_id === p.id })), [view]);
  const stock = useMemo(() => (view.gifts.length ? view.gifts.map((g) => g.wrap) : undefined), [view]);
  const top = useRef<HTMLElement>(null);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } top.current?.scrollIntoView({ block: 'start' }); }, [here]);

  const nav = (bottom: boolean) => (
    <nav aria-label="Sections" className={bottom ? 'fixed inset-x-0 bottom-0 z-30 border-t-3 border-line bg-paper-200 pb-[env(safe-area-inset-bottom)] md:hidden' : 'hidden md:flex'}>
      <ul className={bottom ? 'flex' : 'flex gap-1'}>
        {tabs.map((t) => {
          const on = t.id === here;
          return <li key={t.id} className={bottom ? 'min-w-0 flex-1' : ''}><a href={`#/x/${x.id}/${t.id}`} aria-current={on ? 'page' : undefined}
            className={bottom ? `flex h-16 flex-col items-center justify-center gap-1.5 font-pixel text-[18px] leading-none no-underline ${on ? 'bg-butter-400' : ''}` : `flex h-13 items-center gap-2.5 border-3 border-b-0 border-line px-5 font-pixel text-[23px] leading-none no-underline [clip-path:polygon(6px_0,calc(100%-6px)_0,calc(100%-6px)_3px,calc(100%-3px)_3px,calc(100%-3px)_6px,100%_6px,100%_100%,0_100%,0_6px,3px_6px,3px_3px,6px_3px)] ${on ? 'bg-butter-400 text-ink' : 'bg-paper-400 text-ink hover:bg-paper-200'}`}>
            {t.id === 'desk' ? <Sprite name="crown" scale={bottom ? 1 : 2} className={bottom ? 'scale-150' : ''} /> : <Glyph name={t.icon} scale={2} />}<span className="truncate">{t.name}</span></a></li>;
        })}
      </ul>
    </nav>
  );

  return (
    <Wall place={santa ? 'post' : 'trade'} title={x.name}>
      <div className={santa ? 'bg-pine-900' : 'bg-night-900'}><Header /></div>
      <Stage className="h-[176px] border-y-3 border-line sm:h-[252px]" scale={roomScale} label={`${santa ? 'The post office' : 'The trading post'}, with ${view.people.map((p) => p.name).join(', ')} standing on the rug.`}
        paint={(c, f) => (santa ? paintPostOffice(c, f, guests) : paintTradingPost(c, f, guests, stock))}><Ice max={14} /></Stage>
      <main ref={top} className="mx-auto w-full max-w-6xl scroll-mt-2 px-3 pt-6 pb-10 sm:px-6">
        <div className="on-wall flex flex-wrap items-center justify-between gap-x-8 gap-y-5 px-1">
          <div className="min-w-0 flex-1 basis-72">
            <h1 className="text-[clamp(38px,6vw,58px)] wrap-break-word">{x.name}</h1>
            <p className="mt-1.5 text-paper-300">{longDate(x.event_at)}</p>
            <div className="mt-3 flex flex-wrap gap-2"><Tag>{budget(x.budget_min, x.budget_max, x.currency)}</Tag>{x.theme && <Tag tone="var(--color-berry-300)">{x.theme}</Tag>}</div>
            {x.description && <p className="mt-3 max-w-xl font-hand text-[21px] leading-7 whitespace-pre-line text-paper-300">{x.description}</p>}
          </div>
          <div className={x.status === 'playing' ? 'max-sm:hidden' : ''}><TownClock to={x.event_at} size="small" /></div>
        </div>
        <div className="relative mt-7 mb-5 border-line md:mb-8 md:border-b-3">{nav(false)}<div className="absolute inset-x-0 top-full max-md:hidden"><Ice max={7} className="top-[3px]" /></div></div>
        <div key={here} className="page-in">
          {here === 'present' && <Present view={view} reload={reload} />}
          {here === 'table' && (view.game ? <TradingTable view={view} reload={reload} /> : <Shelf view={view} />)}
          {here === 'gift' && <GiftEditor key={view.gifts.find((g) => g.mine)?.id} view={view} onSaved={reload} />}
          {here === 'list' && <ListEditor view={view} onSaved={reload} />}
          {here === 'village' && <Villagers view={view} reload={reload} />}
          {here === 'desk' && <Desk view={view} reload={reload} />}
        </div>
      </main>
      <Footer dark /><div className="h-16 md:hidden" />
      {nav(true)}
      <Modal open={tab === 'invite'} onClose={() => tab === 'invite' && go(`/x/${x.id}`, true)} title="Your invitation is sealed" icon="heart"><InviteCard view={view} /></Modal>
    </Wall>
  );
}

function Present({ view, reload }: { view: View; reload: () => Promise<void> }) {
  const x = view.exchange, me = view.people.find((p) => p.id === view.me)!;
  const who = view.people.find((p) => p.id === view.assignment?.recipient_id);
  if (x.status !== 'revealed' || !who) return (
    <Window title="Not quite yet" icon="clock">
      <Empty sprite={<Parcel wrap={0} scale={7} className="opacity-90" />} title={x.status === 'drawn' ? 'The names are drawn and sealed' : 'Your present is still being wrapped'}>
        {x.status === 'drawn' ? 'As soon as the host hands them out, a present will be waiting for you right here.' : 'Once everyone has joined, the host will draw the names and you’ll unwrap yours here.'}
      </Empty>
      <div className="mt-2 flex flex-wrap justify-center gap-1">{!me.has_list && <LinkButton href={`#/x/${x.id}/list`} tone="berry" icon="star">Write my wishlist</LinkButton>}{view.is_host && <LinkButton href={`#/x/${x.id}/desk`} tone={me.has_list ? 'berry' : 'paper'} icon="shuffle">Go to the host desk</LinkButton>}</div>
    </Window>
  );
  return (
    <Reveal recipient={who} opened={!!view.assignment!.opened_at} onOpen={() => { if (!view.assignment!.opened_at) api.openPresent(x.id).then(reload).catch(sayOops); }}>
      <div className="grid items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
        <Window title={`${who.name}’s wishlist`} icon="star"><Wishlist who={who} sections={view.sections} /></Window>
        <Shopping view={view} reload={reload} name={who.name} />
      </div>
    </Reveal>
  );
}

const STAGES: { id: GiftStage; name: string }[] = [{ id: 'looking', name: 'Still looking' }, { id: 'bought', name: 'Bought it' }, { id: 'wrapped', name: 'Wrapped!' }];

function Shopping({ view, reload, name }: { view: View; reload: () => Promise<void>; name: string }) {
  const x = view.exchange;
  const [cost, setCost] = useState(view.cost?.amount?.toString() ?? '');
  const [busy, setBusy] = useState(false);
  const stage = view.cost?.stage ?? 'looking';
  const amount = cost.trim() === '' ? null : Number(cost), bad = amount !== null && !(amount >= 0 && amount < 1e6);
  const save = async (a: number | null, s: GiftStage) => {
    setBusy(true);
    try { await api.saveCost(x.id, a, s); await reload(); if (s === 'wrapped' && stage !== 'wrapped') say(`Wrapped and ready. ${name} won’t suspect a thing.`); } catch (e) { sayOops(e); } finally { setBusy(false); }
  };
  return (
    <Window title="Your shopping" icon="gift" bar="var(--color-pine-500)">
      <fieldset><legend className="label">How’s it going?</legend><div className="grid gap-0.5">{STAGES.map((s, i) => { const on = s.id === stage; return <button key={s.id} type="button" aria-pressed={on} disabled={busy} onClick={() => save(bad ? null : amount, s.id)} className="pix flex min-h-12 items-center gap-3 px-3 text-left font-pixel text-[22px] leading-none" style={{ ['--fill' as string]: on ? 'var(--color-butter-400)' : 'var(--color-paper-100)', ['--edge' as string]: on ? 'var(--color-line)' : 'var(--color-bark-200)' }}><span className="grid w-8 place-items-center">{i === 0 ? <Glyph name="search" /> : i === 1 ? <Sprite name="coin" scale={2} /> : <Parcel wrap={0} scale={2} />}</span>{s.name}</button>; })}</div></fieldset>
      <form className="mt-6" onSubmit={(e) => { e.preventDefault(); if (!bad) void save(amount, stage); }}>
        <Field label={`What did it cost? (${x.currency})`} optional error={bad ? 'Use a plain number.' : null} help={`Aim for ${budget(x.budget_min, x.budget_max, x.currency).toLowerCase()}. The host only ever sees group totals.`}>{(a) => <span className="flex gap-1"><input {...a} className="field min-w-0 flex-1" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} />{amount !== (view.cost?.amount ?? null) && !bad && <Button small type="submit" busy={busy}>Save</Button>}</span>}</Field>
      </form>
      <div className="mt-4 px-4"><BudgetTrack amount={bad ? null : amount} x={x} /></div>
    </Window>
  );
}
