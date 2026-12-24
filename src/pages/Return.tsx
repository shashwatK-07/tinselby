import { useEffect, useRef, useState } from 'react';
import { api } from '../data/api';
import { go } from '../lib/router';
import { Button, Empty, LinkButton, Sprite, Window } from '../ui/kit';
import { Footer, Wall } from '../ui/Shell';
import { say } from '../ui/Toasts';
import { Doorstep } from './NewExchange';

/** Redeeming waits for a tap, because chat apps open links to preview them and keys only work once. */
export default function Return({ code }: { code: string }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  return (
    <Wall place="town" title="Welcome back"><Doorstep />
      <main className="relative z-10 mx-auto -mt-14 w-full max-w-xl px-3 sm:-mt-20">
        <Window title="Welcome back" icon="key" bar="var(--color-pine-500)">
          <Empty sprite={<Sprite name={error ? 'snowman' : 'postmaster'} scale={4} idle />} title={error ? 'That key doesn’t fit' : 'You’ve got a return key'}>{error ?? 'Use it here and this browser will remember you. It only works once, so make sure this is the device you want.'}</Empty>
          <div className="flex justify-center">{error ? <LinkButton href="#/" icon="left">Back to town</LinkButton> : <Button tone="berry" icon="door" busy={busy} onClick={async () => { setBusy(true); try { const id = await api.redeemKey(code); say('There you are! We kept your seat warm.'); go(`/x/${id}`, true); } catch (e) { if (alive.current) setError((e as Error).message); } finally { if (alive.current) setBusy(false); } }}>Let me in</Button>}</div>
        </Window>
      </main><Footer /></Wall>
  );
}
