import { useEffect, useState } from 'react';
import { api } from '../data/api';
import { budget, longDate, shortDate } from '../lib/format';
import { go } from '../lib/router';
import type { Invitation } from '../lib/types';
import { CodeEntry } from './Landing';
import { Doorstep } from './NewExchange';
import { ProfileForm, blankProfile } from '../ui/ProfileForm';
import { Empty, LinkButton, Loading, Rule, Sprite, Tag, Window } from '../ui/kit';
import { Footer, Wall } from '../ui/Shell';
import { say } from '../ui/Toasts';

export default function Join({ code }: { code?: string }) {
  const [inv, setInv] = useState<Invitation | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setInv(null); setError(null);
    if (!code) return;
    let live = true;
    api.lookup(code).then((i) => { if (!live) return; if (i.already_in) go(`/x/${i.id}`, true); else setInv(i); }).catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [code]);

  return (
    <Wall place="town" title={inv ? inv.name : 'Join an exchange'}>
      <Doorstep />
      <main className="relative z-10 mx-auto -mt-14 w-full max-w-2xl px-3 sm:-mt-20 sm:px-6">
        {!code || error ? (
          <Window level="h1" title="Knock knock" icon="door" bar="var(--color-pine-500)">
            {error && <div className="mb-6"><Empty sprite={<Sprite name="snowman" scale={5} idle />} title="Nobody answered">{error}</Empty><Rule className="mt-3" /></div>}
            <CodeEntry autoFocus={!code} />
          </Window>
        ) : !inv ? <div className="pix panel"><Loading>Knocking on the door…</Loading></div> : <Letter inv={inv} code={code} />}
      </main>
      <Footer />
    </Wall>
  );
}

function Letter({ inv, code }: { inv: Invitation; code: string }) {
  const santa = inv.kind === 'santa';
  return (
    <div className="grid gap-5">
      <div className="pix p-2.5 sm:p-3" style={{ ['--fill' as string]: santa ? 'repeating-linear-gradient(135deg, var(--color-berry-600) 0 12px, var(--color-paper-100) 12px 24px, var(--color-pine-500) 24px 36px, var(--color-paper-100) 36px 48px)' : 'repeating-linear-gradient(135deg, var(--color-night-700) 0 12px, var(--color-paper-100) 12px 24px, var(--color-butter-400) 24px 36px, var(--color-paper-100) 36px 48px)', ['--cast' as string]: '0 24px 36px -14px rgb(21 30 42 / 0.5)' }}>
        <div className="bg-paper-100 px-5 py-7 text-center shadow-[0_0_0_3px_var(--color-line)] sm:px-10">
          <Sprite name={santa ? 'postmaster' : 'elephant'} scale={3} idle />
          <p className="mt-3 font-hand text-2xl">{inv.host_name} has invited you to</p>
          <h1 className="mt-1 text-[42px] wrap-break-word sm:text-[54px]">{inv.name}</h1>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Tag tone={santa ? 'var(--color-pine-300)' : 'var(--color-night-300)'}>{santa ? 'Secret Santa' : 'White Elephant'}</Tag>
            <Tag>{budget(inv.budget_min, inv.budget_max, inv.currency)}</Tag>
            {inv.theme && <Tag tone="var(--color-berry-300)">{inv.theme}</Tag>}
          </div>
          <p className="mt-5 text-lg font-medium">{longDate(inv.event_at)}</p>
          {inv.description && <p className="mx-auto mt-3 max-w-md font-hand text-[22px] leading-7 whitespace-pre-line">{inv.description}</p>}
          <p className="help mt-4">{santa ? 'You’ll be matched with one person, in secret, and buy them a gift.' : 'Bring one gift. Take turns opening parcels or stealing each other’s.'} {inv.people} of {inv.max_players} places taken. Replies close {shortDate(inv.register_by)}.</p>
        </div>
      </div>
      {inv.closed ? (
        <Window title="Replies have closed" icon="lock"><p>This exchange isn’t taking new names any more. Ask {inv.host_name} to reopen it, or start one of your own.</p><LinkButton href="#/new" className="mt-4" icon="gift">Start an exchange</LinkButton></Window>
      ) : (
        <Window title="Count me in" icon="pencil" bar={santa ? 'var(--color-pine-500)' : 'var(--color-night-700)'}>
          <ProfileForm start={blankProfile()} action="Step inside" onSubmit={async (p) => {
            const id = await api.join(code, p);
            say(santa ? `Welcome, ${p.name}! Leave your Santa a wishlist.` : `Welcome, ${p.name}! Tell me what you’re bringing.`, santa ? 'postmaster' : 'elephant');
            go(`/x/${id}/${santa ? 'list' : 'gift'}`);
          }} />
        </Window>
      )}
    </div>
  );
}
