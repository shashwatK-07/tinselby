import { createClient } from '@supabase/supabase-js';
import type { Backend } from './api';

/** Supabase. Visitors get an anonymous account the first time they do something. */
export function openLive(url: string, key: string): Backend {
  const sb = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'tinselby.session' } });
  let signing: Promise<void> | undefined;
  const signIn = () => (signing ??= (async () => {
    const { data } = await sb.auth.getSession();
    if (data.session) return;
    const { error } = await sb.auth.signInAnonymously();
    if (error) throw new Error(/disabled/i.test(error.message) ? 'The town gate is locked: anonymous sign-ins are switched off in Supabase.' : error.message);
  })().catch((e) => { signing = undefined; throw e; }));

  return {
    known: async () => !!(await sb.auth.getSession()).data.session,
    async rpc(fn, args) {
      await signIn();
      const { data, error } = await sb.rpc(fn, args);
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
