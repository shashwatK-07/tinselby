import { createClient } from '@supabase/supabase-js';
import type { Backend } from './api';
import { steadyStorage, wasUnsigned } from './session';

const KEY = 'tinselby.session';
const OFFLINE = 'Failed to fetch';

/** Supabase. Visitors get an anonymous account the first time they do something. */
export function openLive(url: string, key: string): Backend {
  const storage = steadyStorage();
  const sb = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: KEY, storage } });
  let signing: Promise<string> | undefined;

  /** The guest's token, checked every time. Without one, Supabase would quietly send the request as nobody. */
  const token = () => (signing ??= (async () => {
    const { data } = await sb.auth.getSession();
    if (data.session) return data.session.access_token;
    // Still on file but couldn't be renewed: the connection is down. A new account here would lose their place.
    if (await storage.getItem(KEY)) throw new Error(OFFLINE);
    const { data: fresh, error } = await sb.auth.signInAnonymously();
    if (error) throw new Error(/disabled/i.test(error.message) ? 'The town gate is locked: anonymous sign-ins are switched off in Supabase.'
      : error.status === 429 ? 'A lot of guests are arriving at once. Wait a few minutes, then try again.' : error.message);
    return fresh.session!.access_token;
  })().finally(() => { signing = undefined; }));

  return {
    known: async () => !!(await sb.auth.getSession()).data.session,
    async rpc(fn, args) {
      const call = async () => sb.rpc(fn, args).setHeader('Authorization', `Bearer ${await token()}`);
      let { data, error, status } = await call();
      if (error && wasUnsigned(error, status)) {
        await sb.auth.refreshSession();
        ({ data, error, status } = await call());
      }
      if (error) throw new Error(error.message);
      return data;
    },
    watch(exchange, onChange) {
      let live = false, last = Date.now();
      const pull = () => { last = Date.now(); onChange(); };
      const channel = sb.channel(`pulse:${exchange}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'pulses', filter: `exchange_id=eq.${exchange}` }, pull)
        .subscribe((s) => { const was = live; live = s === 'SUBSCRIBED'; if (live && !was) pull(); });
      // If the live line drops, ask politely every few seconds instead.
      const timer = setInterval(() => { if (!document.hidden && Date.now() - last > (live ? 45000 : 5000)) pull(); }, 2500);
      const wake = () => { if (!document.hidden) pull(); };
      document.addEventListener('visibilitychange', wake);
      return () => { clearInterval(timer); document.removeEventListener('visibilitychange', wake); void sb.removeChannel(channel); };
    },
  };
}
