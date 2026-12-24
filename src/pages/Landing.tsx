import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { api, liveAvailable, practising, setPractice } from '../data/api';
import { normaliseCode, shortDate } from '../lib/format';
import { go } from '../lib/router';
import type { Summary } from '../lib/types';
import type { Scarf } from '../pixel/palette';
import { Stage, stageScale } from '../pixel/Stage';
import { paintPostOffice, paintTradingPost, type Guest } from '../pixel/scenes/rooms';
import { paintVillage, villageLayout, villageSurface, type Door } from '../pixel/scenes/village';
import type { VillagerName } from '../pixel/sprites';
import { Button, Glyph, LinkButton, Sprite, TownClock, Window } from '../ui/kit';
import { Footer, Header, Wall } from '../ui/Shell';

const guests = (...g: [VillagerName, Scarf][]): Guest[] => g.map(([villager, scarf]) => ({ villager, scarf }));
const POST_GUESTS = guests(['fox', 'midnight'], ['cat', 'plum'], ['robin', 'evergreen'], ['snowman', 'butter']);
const TRADE_GUESTS = guests(['bear', 'butter'], ['reindeer', 'cranberry'], ['gingerbread', 'sage'], ['penguin', 'cranberry']);
/** Short laptop windows get smaller buildings, so the title keeps the sky to itself. */
const heroScale = (w: number, h: number) => (h < 780 ? Math.min(3, stageScale(w)) : stageScale(w));
const roomScale = (w: number) => (w < 420 ? 2 : 3);

function Hero({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [awake, setAwake] = useState<Door>(null);
  useLayoutEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, []);
  const s = heroScale(size.w, size.h);
  const at = villageLayout(Math.ceil(size.w / s), Math.ceil(size.h / s));
  const door = (which: Exclude<Door, null>, href: string, label: string, hint: string) => {
    const b = at[which];
    return (
      <a href={href} aria-label={`${label}. ${hint}`} className="group absolute block no-underline"
        style={{ left: b.x * s, top: b.y * s, width: b.w * s, height: b.h * s }}
        onPointerEnter={() => setAwake(which)} onPointerLeave={() => setAwake(null)} onFocus={() => setAwake(which)} onBlur={() => setAwake(null)}>
        <span className={`pix absolute bottom-[calc(100%-6px)] left-1/2 w-max -translate-x-1/2 px-3 pt-1.5 pb-1 font-pixel text-xl leading-none text-ink transition-all duration-150 max-sm:hidden ${awake === which ? 'opacity-100' : 'translate-y-2 opacity-0'}`}>{hint}</span>
      </a>
    );
  };
  return (
    <div ref={ref} className="relative h-[max(600px,min(94svh,900px))]">
      <Stage className="h-full w-full" scale={heroScale} surface={villageSurface} label="A small snowy village at dusk. A green post office and a wooden trading post stand either side of a lit Christmas tree while villagers carry presents through the snow."
        paint={(c, f) => paintVillage(c, f, awake)}>
        {size.w > 0 && <>{door('post', '#/new/santa', 'The Post Office', 'Secret Santa')}{door('trade', '#/new/elephant', 'The Trading Post', 'White Elephant')}</>}
      </Stage>
      <div className="pointer-events-none absolute inset-0">{children}</div>
    </div>
  );
}

function Mode({ kind }: { kind: 'santa' | 'elephant' }) {
  const santa = kind === 'santa';
  const [near, setNear] = useState(false);
  const cast = (santa ? POST_GUESTS : TRADE_GUESTS).map((g) => ({ ...g, hop: near }));
  return (
    <article className="pix flex min-w-0 flex-col text-paper-200" onPointerEnter={() => setNear(true)} onPointerLeave={() => setNear(false)}
      style={{ ['--fill' as string]: santa ? 'var(--color-pine-700)' : 'var(--color-night-800)', ['--cast' as string]: '0 20px 30px -12px rgb(21 30 42 / 0.45)' }}>
      <Stage className="h-[176px] border-b-3 border-line sm:h-[228px]" scale={roomScale} label={santa ? 'Inside the post office, a penguin postmaster sorts letters by the fire.' : 'Inside the trading post, an elephant keeps a counter stacked with presents.'}
        paint={(c, f) => (santa ? paintPostOffice(c, f, cast) : paintTradingPost(c, f, cast))} />
      <div className="flex flex-1 flex-col p-5 sm:p-7">
        <h2 className="text-[40px] sm:text-[46px]">{santa ? 'Secret Santa' : 'White Elephant'}</h2>
        <p className="mt-2 text-[17px] text-paper-300">{santa ? 'Draw one name, keep it quiet, and find that person something they’ll love.' : 'Bring one wrapped gift. Leave with another. Expect a little thieving in between.'}</p>
        <ol className="mt-5 mb-7 grid gap-3">
          {(santa
            ? [['envelope', 'Everyone posts a wishlist'], ['mittens', 'The postmaster pairs you up in secret'], ['bell', 'Unwrap your person’s name and go shopping']]
            : [['ornament', 'Put your gift on the pile'], ['crown', 'On your turn, open a parcel or steal one'], ['frost', 'Gifts stolen too often freeze in place']]
          ).map(([icon, text]) => (
            <li key={text} className="flex items-center gap-4"><span className="grid w-9 shrink-0 place-items-center"><Sprite name={icon as 'bell'} scale={icon === 'envelope' ? 2 : 3} /></span><span>{text}</span></li>
          ))}
        </ol>
        <LinkButton href={`#/new/${kind}`} tone={santa ? 'berry' : 'butter'} icon="right" className="mt-auto self-start">{santa ? 'Start a Secret Santa' : 'Start a White Elephant'}</LinkButton>
      </div>
    </article>
  );
}

export function CodeEntry({ autoFocus }: { autoFocus?: boolean }) {
  const [code, setCode] = useState('');
  const submit = (e: FormEvent) => { e.preventDefault(); if (code.length === 9) go(`/join/${code}`); };
  return (
    <form onSubmit={submit}>
      <label htmlFor="code" className="label">Your invitation code</label>
      <div className="flex flex-wrap gap-2">
        <input id="code" autoFocus={autoFocus} className="field w-auto min-w-0 flex-[1_1_190px] font-pixel text-[30px]! tracking-[0.08em] uppercase" value={code} autoComplete="off" autoCapitalize="characters" spellCheck={false}
          placeholder="ABCD-2345" onChange={(e) => {
            // A pasted link works too.
            const link = e.target.value.match(/join\/([A-Za-z0-9-]{8,9})/);
            setCode(normaliseCode(link ? link[1] : e.target.value));
          }} />
        <Button type="submit" tone="berry" icon="door" disabled={code.length !== 9}>Knock</Button>
      </div>
      <p className="help mt-2">Eight letters and numbers from whoever invited you. Pasting the whole link works too.</p>
    </form>
  );
}

const STATUS: Record<Summary['status'], string> = { open: 'Gathering names', drawn: 'Names drawn', revealed: 'Shopping time', playing: 'Game on', finished: 'All done' };

export default function Landing() {
  const [mine, setMine] = useState<Summary[] | null>(null);
  useEffect(() => { api.mine().then(setMine).catch(() => setMine([])); }, []);
  const next = mine?.filter((m) => new Date(m.event_at).getTime() > Date.now() - 864e5).sort((a, b) => a.event_at.localeCompare(b.event_at))[0];

  return (
    <Wall place="town">
      <div className="relative">
        <Hero>
          <div className="mx-auto max-w-4xl px-5 pt-[clamp(56px,11svh,112px)] text-center text-paper-100">
            <h1 className="font-carol text-[clamp(84px,min(17vw,23svh),168px)] leading-[0.82] [text-shadow:0_4px_0_#1b2635,0_8px_0_rgb(27_38_53/0.45)]">Tinselby</h1>
            <p className="mt-[clamp(-14px,calc(4px-1.4vw),-2px)] font-pixel text-[clamp(20px,2.4vw,25px)] leading-none text-butter-200 [text-shadow:0_2px_0_#1b2635]">By Shash</p>
            <p className="mt-1.5 font-pixel text-[clamp(26px,4.4vw,38px)] leading-[1.05] [text-shadow:0_2px_0_#1b2635]">Good things come in little packages.</p>
            <div className="pointer-events-auto mt-6 flex flex-wrap justify-center gap-2">
              <LinkButton href="#/new" tone="berry" icon="gift">Start an exchange</LinkButton>
              <LinkButton href="#/join" icon="key">I have a code</LinkButton>
            </div>
            {liveAvailable && !practising && <button type="button" className="pointer-events-auto mt-3 min-h-11 px-3 text-paper-200 underline underline-offset-4 hover:text-butter-200" onClick={() => setPractice(true)}>or wander the practice town first</button>}
          </div>
        </Hero>
        <Header over bare />
      </div>

      <main className="mx-auto w-full max-w-6xl px-3 sm:px-6">
        {mine && mine.length > 0 && (
          <section aria-labelledby="mine" className="pt-6 pb-4">
            <h2 id="mine" className="mb-3 text-[34px]">Your exchanges</h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {mine.map((m) => (
                <li key={m.id} className="min-w-0"><a href={`#/x/${m.id}`} className="pix group flex items-center gap-4 p-4 no-underline transition-transform hover:-translate-y-1" style={{ ['--fill' as string]: 'var(--color-paper-100)', ['--cast' as string]: '0 12px 20px -10px rgb(21 30 42 / 0.35)' }}>
                  <span className="grid h-16 w-16 shrink-0 place-items-center" style={{ background: m.kind === 'santa' ? 'var(--color-pine-700)' : 'var(--color-night-700)' }}><Sprite name={m.kind === 'santa' ? 'envelope' : 'elephant'} scale={m.kind === 'santa' ? 3 : 2} idle={m.kind !== 'santa'} /></span>
                  <span className="min-w-0 flex-1"><span className="block truncate font-pixel text-2xl leading-tight">{m.name}</span>
                    <span className="help block">{STATUS[m.status]} · {shortDate(m.event_at)} · {m.people} {m.people === 1 ? 'villager' : 'villagers'}</span></span>
                  <Glyph name="right" scale={2} className="shrink-0 text-berry-600 transition-transform group-hover:translate-x-1" />
                </a></li>
              ))}
            </ul>
          </section>
        )}

        <section aria-label="Two ways to play" className="grid gap-5 pt-6 md:grid-cols-2 md:gap-7"><Mode kind="santa" /><Mode kind="elephant" /></section>

        <section className="grid items-center gap-8 pt-14 lg:grid-cols-[1.1fr_1fr] lg:gap-12">
          <Window title="Got an invitation?" icon="key" bar="var(--color-pine-500)"><CodeEntry /></Window>
          <div className="text-center">
            {next ? <TownClock to={next.event_at} title={next.name} /> : (
              <div className="pix inline-block p-3" style={{ ['--fill' as string]: 'var(--color-bark-600)' }}>
                <div className="bg-[#2b2530] px-6 py-5 text-paper-300 shadow-[inset_0_4px_0_#1a161f]">
                  <p aria-hidden className="font-pixel text-6xl leading-none text-butter-400 opacity-60">--:--:--</p>
                  <p className="mx-auto mt-3 max-w-64 text-sm">The town clock is waiting. Start or join an exchange and it will count down to your date.</p>
                </div>
              </div>
            )}
          </div>
        </section>

        <section aria-labelledby="ask" className="pt-14">
          <div className="grid gap-6 md:grid-cols-[240px_1fr] md:gap-10">
            <div className="flex items-end gap-4 md:block"><Sprite name="postmaster" scale={4} idle /><h2 id="ask" className="text-[34px] md:mt-3">Ask at the counter</h2></div>
            <div className="grid content-start gap-3">
              {[
                ['Does anyone need an account?', 'No. Open the invitation, type your name and you’re in. Your browser remembers you, and you can make a private return key to use on another phone or computer.'],
                ['Can the host peek at who has whom?', 'No. The names are locked in the database and each one opens only for the person who drew it. The host sees how many presents have been opened, and that’s all.'],
                ['Who can read my wishlist?', 'You choose, separately for your tastes, your specific wishes, and the things you’d rather not get. Everyone, only your Santa, only the host, or sealed until a date you pick.'],
                ['Can we play White Elephant in person?', 'Yes. Everyone can play from their own phone, and the host can make a move for anyone whose battery gave up.'],
              ].map(([q, a]) => (
                <details key={q} className="pix group" style={{ ['--fill' as string]: 'var(--color-paper-100)' }}>
                  <summary className="flex min-h-13 list-none items-center gap-3 px-4 py-3 font-pixel text-[23px] leading-tight [&::-webkit-details-marker]:hidden"><span className="flex-1">{q}</span><Glyph name="plus" scale={2} className="text-berry-600 group-open:hidden" /><Glyph name="minus" scale={2} className="hidden text-berry-600 group-open:inline-block" /></summary>
                  <p className="px-4 pb-4 text-[16px]">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </Wall>
  );
}
