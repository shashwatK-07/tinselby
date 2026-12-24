import { LayoutGroup, MotionConfig, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { api } from '../data/api';
import { categoryShort } from '../data/categories';
import { money } from '../lib/format';
import { match, touches, type Match } from '../lib/match';
import { frozen, heldBy, mayAct, option, stealsLeft } from '../lib/rules';
import { sfx } from '../lib/sfx';
import type { Gift, Move, MoveKind, View } from '../lib/types';
import { budgetVerdict } from './Budget';
import { VIBES } from './GiftEditor';
import { Button, Empty, Glyph, Modal, Parcel, Sprite, Tag, Window } from './kit';
import { sayOops } from './Toasts';
import { section } from './Wishlist';

const GLIDE = { type: 'spring', stiffness: 260, damping: 26 } as const;

export function useMatches(view: View) {
  return useMemo(() => {
    const likes = { tastes: section(view.sections, view.me, 'tastes')?.data, wishes: section(view.sections, view.me, 'wishes')?.data, limits: section(view.sections, view.me, 'limits')?.data };
    return new Map<string, { m: Match; n: number }>(view.gifts.map((g) => [g.id, { m: g.mine ? null : match(g.detail, likes), n: g.detail && !g.mine ? touches(g.detail, likes.tastes) : 0 }]));
  }, [view]);
}

function Picture({ g, scale }: { g: Gift; scale: number }) {
  if (!g.detail || (!g.opened && !g.detail.image)) return <Parcel wrap={g.wrap} scale={scale} />;
  if (g.detail.image) return <img src={g.detail.image} alt="" draggable={false} style={{ width: 16 * scale, height: 16 * scale, imageRendering: 'pixelated' }} />;
  return <span className="grid place-items-center" style={{ width: 16 * scale, height: 16 * scale }}><Sprite name={g.detail.category} scale={scale} /></span>;
}

function Steals({ g, v }: { g: Gift; v: View }) {
  const left = stealsLeft(g, v);
  if (left === null) return g.steals ? <span className="text-sm">Stolen {g.steals}×</span> : null;
  if (left === 0) return <span className="inline-flex items-center gap-1 font-pixel text-lg leading-none text-night-700"><Glyph name="snow" scale={1} />Frozen</span>;
  return <span className="inline-flex gap-1" role="img" aria-label={`${left} ${left === 1 ? 'steal' : 'steals'} left`} title={`${left} ${left === 1 ? 'steal' : 'steals'} left`}>{Array.from({ length: v.exchange.rules.max_steals ?? 3 }, (_, i) => <Glyph key={i} name="hand" scale={1} className={i < left ? 'text-berry-600' : 'text-bark-200 opacity-60'} />)}</span>;
}

const MATCH_TONE = { great: 'var(--color-butter-400)', good: 'var(--color-pine-300)', maybe: 'var(--color-pine-100)', no: 'var(--color-berry-100)' };

export function GiftCard({ g, v, hint, live, onPick }: { g: Gift; v: View; hint?: { m: Match }; live: boolean; onPick: () => void }) {
  const o = option(g, v), can = live && !!o.act, cold = g.opened && frozen(g, v);
  const known = g.detail && (g.opened || !v.exchange.rules.wrapped || g.mine);
  return (
    <motion.button layout layoutId={g.id} transition={GLIDE} type="button" onClick={() => { sfx('tick'); onPick(); }}
      aria-label={`${known ? g.detail!.name : 'Wrapped parcel'}${g.hint && !g.opened ? `. Tag says: ${g.hint}` : ''}. ${o.why}`}
      className={`pix group flex w-[calc(100%-6px)] min-w-0 flex-col items-center gap-1.5 px-2 pt-3 pb-2.5 text-center ${can ? 'pickable' : ''}`}
      style={{ ['--fill' as string]: cold ? 'linear-gradient(var(--color-night-100), var(--color-snow-light))' : 'var(--color-paper-100)', zIndex: 1 }}>
      <span className={`relative ${can ? 'group-hover:[animation:wiggle_420ms_steps(6)]' : ''}`}><Picture g={g} scale={4} />{cold && <span className="absolute -right-3 -bottom-1"><Sprite name="frost" scale={2} /></span>}</span>
      <span className={`line-clamp-2 w-full leading-[1.05] wrap-break-word ${known ? 'font-pixel text-[19px]' : 'font-hand text-[18px]'}`}>{known ? g.detail!.name : g.hint ? `“${g.hint}”` : 'No hint on this one'}</span>
      {g.mine && !g.opened && <span className="text-sm text-mute">You brought this</span>}
      {g.opened && <Steals g={g} v={v} />}
      {hint?.m?.label && v.game?.phase !== 'done' && <span className="px-1.5 py-0.5 font-pixel text-[17px] leading-none" style={{ background: MATCH_TONE[hint.m.tone] }}>{hint.m.label}</span>}
    </motion.button>
  );
}

export function describeMove(m: Move, v: View) {
  const n = (id: string | null) => (id === v.me ? 'You' : v.people.find((p) => p.id === id)?.name ?? 'Someone');
  const g = v.gifts.find((x) => x.id === m.gift_id)?.detail?.name ?? 'a parcel';
  const from = m.from_id === v.me ? 'you' : n(m.from_id);
  const text = { open: `${n(m.actor_id)} unwrapped ${g}`, steal: `${n(m.actor_id)} stole ${g} from ${from}`, swap: `${n(m.actor_id)} swapped with ${from} for ${g}`, keep: `${n(m.actor_id)} kept what they had`, skip: `${n(m.actor_id)} moved to the back of the line` }[m.kind];
  return (m.actor_id === v.me && m.kind === 'keep' ? 'You kept what you had' : text) + (m.by_host ? ' (host’s hand)' : '');
}

export function TradingTable({ view: v, reload }: { view: View; reload: () => Promise<void> }) {
  const [pick, setPick] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const matches = useMatches(v);
  const game = v.game!;
  const active = v.people.find((p) => p.id === game.active_id);
  const mineNow = game.active_id === v.me, live = mayAct(v), done = game.phase === 'done';
  const pile = v.gifts.filter((g) => !g.holder_id);
  const order = game.order.map((id) => v.people.find((p) => p.id === id)!).filter(Boolean);
  const chosen = v.gifts.find((g) => g.id === pick);
  const displaced = game.phase === 'turns' && game.active_id !== game.order[game.turn];
  const picks = v.gifts.filter((g) => option(g, v).act && (matches.get(g.id)?.m?.score ?? 0) >= 38).sort((a, b) => matches.get(b.id)!.m!.score - matches.get(a.id)!.m!.score);

  const act = async (kind: MoveKind, gift: string | null) => {
    setBusy(true);
    try { await api.move(v.exchange.id, kind, gift, game.version); sfx(kind === 'open' ? 'open' : 'steal'); setPick(null); }
    catch (e) { sayOops(e, 'elephant'); setPick(null); } finally { await reload(); setBusy(false); }
  };

  const line = done ? 'That’s every parcel traded. What a haul!'
    : game.phase === 'final' ? (mineNow ? 'You went first, so you get the last word. Swap with someone, or keep what you have.' : `${active?.name} went first, so they get one last swap.`)
      : displaced ? (mineNow ? 'You’ve been robbed! Open a parcel, or go and rob somebody else.' : `${active?.name} was just robbed and picks again.`)
        : mineNow ? (pile.length === v.gifts.length ? 'You’re up first. Choose any parcel from the pile.' : 'Your turn! Open a parcel from the pile, or steal something you like.')
          : `${active?.name} is choosing.${live ? ' You can move for them if they need a hand.' : ''}`;

  return (
    <MotionConfig reducedMotion="user"><LayoutGroup>
      <div className="grid gap-5">
        <section aria-live="polite" className="pix flex flex-wrap items-center gap-x-5 gap-y-3 p-4 sm:px-6" style={{ ['--fill' as string]: mineNow && !done ? 'var(--color-butter-400)' : 'var(--color-paper-200)', ['--cast' as string]: '0 14px 22px -10px rgb(10 18 28 / 0.6)' }}>
          {done ? <Sprite name="crown" scale={5} /> : active && <Sprite name={active.villager} scarf={active.scarf} scale={4} idle className="bob" />}
          <div className="min-w-0 flex-1 basis-56"><p className="text-sm font-medium">{done ? 'Game over' : game.phase === 'final' ? 'Last turn' : `Turn ${game.turn + 1} of ${game.order.length}`}</p><h2 className="text-[27px] leading-[1.05] sm:text-[31px]">{line}</h2></div>
          {live && game.phase === 'final' && <Button tone="berry" busy={busy} icon="heart" onClick={() => act('keep', null)}>{mineNow ? 'Keep mine' : 'Keep theirs'}</Button>}
          {v.is_host && !mineNow && game.phase === 'turns' && !displaced && game.turn < game.order.length - 1 && <Button small busy={busy} onClick={() => act('skip', null)}>Send to the back</Button>}
        </section>

        <ol className="no-bar flex gap-1 overflow-x-auto pt-3 pb-1 text-paper-200" aria-label="Turn order" tabIndex={0}>
          {order.map((p, i) => {
            const now = p.id === game.active_id, past = done || i < game.turn || game.phase === 'final';
            return <li key={p.id} className="relative flex min-w-[74px] flex-col items-center gap-1 px-1" aria-current={now || undefined}>
              {now && <Glyph name="down" scale={1} className="blink absolute -top-3 text-butter-400" />}
              <span className={past && !now ? 'opacity-55' : ''}><Sprite name={p.villager} scarf={p.scarf} scale={2} idle={now} /></span>
              <span className={`max-w-20 truncate font-pixel text-lg leading-none ${now ? 'text-butter-400' : ''}`}>{p.id === v.me ? 'You' : p.name}</span>
              <span className="text-xs leading-none text-night-300">{now ? 'choosing' : past ? <Glyph name="check" scale={1} label="has had a turn" /> : `${i + 1}`}</span>
            </li>;
          })}
        </ol>

        {live && !done && mineNow && picks.length > 0 && (
          <p className="pix on-wall flex items-center gap-3 px-4 py-2.5" style={{ ['--fill' as string]: 'var(--color-night-700)' }}><Sprite name="elephant" scale={1} /><span>Between us, <button type="button" className="font-medium text-butter-400 underline underline-offset-3" onClick={() => setPick(picks[0].id)}>{picks[0].detail!.name}</button> looks like your sort of thing.</span></p>
        )}

        {pile.length > 0 && (
          <Window title={`The pile (${pile.length} left)`} icon="gift" bar="var(--color-berry-600)" body="p-3 sm:p-4">
            <div className="grid grid-cols-2 gap-2 xs:grid-cols-3 sm:grid-cols-4 lg:grid-cols-6">{pile.map((g) => <GiftCard key={g.id} g={g} v={v} hint={matches.get(g.id)} live={live} onPick={() => setPick(g.id)} />)}</div>
          </Window>
        )}

        <Window title={done ? 'Who went home with what' : 'In people’s hands'} icon="hand" bar="var(--color-night-500)" body="p-3 sm:p-4">
          <div className="grid grid-cols-2 gap-x-2 gap-y-4 sm:grid-cols-3 lg:grid-cols-4">
            {order.map((p) => {
              const g = heldBy(v.gifts, p.id), now = p.id === game.active_id;
              return (
                <div key={p.id} className="flex min-w-0 flex-col p-2" style={{ background: now ? 'var(--color-butter-200)' : 'var(--color-paper-300)', boxShadow: now ? '0 0 0 3px var(--color-butter-600)' : undefined }}>
                  <p className="mb-2 flex items-center gap-2 font-pixel text-[21px] leading-none"><Sprite name={p.villager} scarf={p.scarf} scale={2} /><span className="truncate">{p.id === v.me ? 'You' : p.name}</span></p>
                  {g ? <GiftCard g={g} v={v} hint={matches.get(g.id)} live={live} onPick={() => setPick(g.id)} />
                    : <div className="m-[3px] grid min-h-32 flex-1 place-items-center border-3 border-dashed border-bark-200 p-2 text-center font-hand text-lg leading-5 text-mute">{now ? 'Choosing…' : 'Empty-handed'}</div>}
                  {done && g?.detail && <p className="mt-2 text-center text-sm text-mute">Brought by {v.people.find((x) => x.id === g.detail!.brought_by)?.name ?? 'someone'}</p>}
                </div>
              );
            })}
          </div>
        </Window>

        <Window title="What happened" icon="flag" bar="var(--color-bark-600)">
          {v.moves.length ? <ol className="max-h-64 overflow-y-auto font-hand text-[20px] leading-8" reversed>{[...v.moves].reverse().map((m) => <li key={m.id} className="flex items-center gap-3"><Glyph name={m.kind === 'open' ? 'gift' : m.kind === 'keep' ? 'heart' : m.kind === 'skip' ? 'clock' : 'hand'} scale={1} className="text-berry-600" /><span>{describeMove(m, v)}</span></li>)}</ol> : <p className="text-mute">Nothing yet. The first parcel is always the scariest.</p>}
        </Window>
      </div>

      <Modal open={!!chosen} onClose={() => setPick(null)} title={chosen?.opened ? 'On the table' : 'A parcel'} icon="gift" bar="var(--color-night-700)">
        {chosen && <GiftDetail g={chosen} v={v} live={live} busy={busy} m={matches.get(chosen.id)} onAct={act} />}
      </Modal>
    </LayoutGroup></MotionConfig>
  );
}

export function GiftDetail({ g, v, live, busy, m, onAct }: { g: Gift; v: View; live: boolean; busy: boolean; m?: { m: Match; n: number }; onAct: (k: MoveKind, id: string) => void }) {
  const o = option(g, v), d = g.detail, x = v.exchange, holder = v.people.find((p) => p.id === g.holder_id), actor = v.people.find((p) => p.id === v.game?.active_id);
  const forOther = actor && actor.id !== v.me ? ` for ${actor.name}` : '';
  return (
    <div className="grid justify-items-center gap-4 text-center">
      <Picture g={g} scale={8} />
      <div><h3 className="text-[34px] wrap-break-word">{d ? d.name : 'What could it be?'}</h3>{d?.description && <p className="mt-1.5 text-mute">{d.description}</p>}{g.hint && <p className="mt-2 font-hand text-xl">The tag says “{g.hint}”</p>}</div>
      {d && <div className="flex flex-wrap justify-center gap-2"><Tag tone="var(--color-pine-100)">{categoryShort(d.category)}</Tag>{d.value !== null && <Tag tone={budgetVerdict(d.value, x).ok ? undefined : 'var(--color-berry-300)'}>About {money(d.value, x.currency)}</Tag>}{d.vibe && <Tag tone="var(--color-night-100)">{VIBES.find((z) => z.id === d.vibe)!.name}</Tag>}</div>}
      {d?.value != null && !budgetVerdict(d.value, x).ok && <p className="help">{budgetVerdict(d.value, x).word}</p>}
      {m?.m && m.m.reasons.length > 0 && (
        <div className="w-full px-4 py-3 text-left" style={{ background: MATCH_TONE[m.m.tone] }}><p className="font-pixel text-[23px] leading-tight">{m.m.label}{m.n > 1 && m.m.tone !== 'no' ? ` Matches ${m.n} of your favourites.` : ''}</p><ul className="mt-1 list-inside text-[15px]">{m.m.reasons.map((r) => <li key={r}>{r}</li>)}</ul><p className="mt-1.5 text-sm opacity-75">From your own list. Nobody else sees this.</p></div>
      )}
      {v.game && <p>{g.opened && holder && o.act === null && v.game.phase !== 'done' ? `${holder.id === v.me ? 'You have' : `${holder.name} has`} this. ` : ''}{o.why}</p>}
      {live && o.act && <Button tone="berry" busy={busy} icon={o.act === 'open' ? 'gift' : 'hand'} onClick={() => onAct(o.act!, g.id)}>{o.act === 'open' ? `Open it${forOther}` : o.act === 'swap' ? `Swap with ${holder?.id === v.me ? 'you' : holder?.name}${forOther}` : `Steal it from ${holder?.id === v.me ? 'you' : holder?.name}${forOther}`}</Button>}
      {!live && v.game?.phase !== 'done' && v.game && <p className="help">You can choose when it’s your turn.</p>}
    </div>
  );
}

/** Before the game: parcels gathering on the shelf. */
export function Shelf({ view: v }: { view: View }) {
  const [pick, setPick] = useState<string | null>(null);
  const matches = useMatches(v);
  const chosen = v.gifts.find((g) => g.id === pick);
  const players = v.people.filter((p) => p.playing), missing = players.filter((p) => !p.has_gift);
  return (
    <div className="grid gap-5">
      <Window title={`On the shelf (${v.gifts.length} of ${players.length})`} icon="gift" bar="var(--color-berry-600)" body="p-3 sm:p-4">
        {v.gifts.length ? <div className="grid grid-cols-2 gap-2 xs:grid-cols-3 sm:grid-cols-4 lg:grid-cols-6">{v.gifts.map((g) => <GiftCard key={g.id} g={g} v={v} hint={matches.get(g.id)} live={false} onPick={() => setPick(g.id)} />)}</div>
          : <Empty sprite={<Parcel wrap={2} scale={5} />} title="Bare shelves">The first gift to arrive gets the best spot.</Empty>}
      </Window>
      <Window title="Before we begin" icon="people" bar="var(--color-night-500)">
        {missing.length ? <><p>Still waiting for a gift from:</p><ul className="mt-3 flex flex-wrap gap-4">{missing.map((p) => <li key={p.id} className="grid justify-items-center gap-1"><Sprite name={p.villager} scarf={p.scarf} scale={3} /><span className="font-pixel text-xl leading-none">{p.id === v.me ? 'You' : p.name}</span></li>)}</ul></>
          : <p>Every gift is in. {v.is_host ? 'Start the game from your desk when everyone’s settled.' : 'The host can start whenever everyone’s settled.'}</p>}
      </Window>
      <Modal open={!!chosen} onClose={() => setPick(null)} title="A parcel" icon="gift" bar="var(--color-night-700)">{chosen && <GiftDetail g={chosen} v={v} live={false} busy={false} m={matches.get(chosen.id)} onAct={() => {}} />}</Modal>
    </div>
  );
}
