import { PGlite } from '@electric-sql/pglite';
import shim from './shim.sql?raw';
import type { Backend } from './api';
import { seed } from './seed';

/**
 * A pretend town inside this browser tab: real Postgres (compiled to
 * WebAssembly) running the very same migrations as the live site. You can be
 * any villager, which is the point.
 */
const files = import.meta.glob<string>('../../supabase/migrations/*.sql', { query: '?raw', import: 'default', eager: true });
const STORE = 'idb://tinselby-practice-1', WHO = 'tinselby.practice.who';

let me = '';
const setMe = (id: string) => { me = id; try { localStorage.setItem(WHO, id); } catch { /* fine */ } };
const listeners = new Set<() => void>();
export type Persona = { user_id: string; name: string };
let db: PGlite;

/** Only one tab may own the stored copy. Others get a fresh town in memory. */
const claim = () => new Promise<boolean>((ok) => {
  if (!navigator.locks) return ok(false);
  void navigator.locks.request('tinselby-practice', { ifAvailable: true }, (lock) => { ok(!!lock); return lock ? new Promise(() => {}) : undefined; });
});

const boot = async (where?: string, loadDataDir?: Blob) => { const d = new PGlite(where, { loadDataDir }); await d.waitReady; return d; };
const wipe = () => new Promise<void>((ok) => { const r = indexedDB.deleteDatabase(`/pglite/${STORE.slice(6)}`); r.onsuccess = r.onerror = r.onblocked = () => ok(); });
const BUILT = 'tinselby.practice.built';
const built = (v?: boolean) => { try { if (v === true) localStorage.setItem(BUILT, '1'); else if (v === false) localStorage.removeItem(BUILT); return localStorage.getItem(BUILT) === '1'; } catch { return false; } };

async function call(user: string, fn: string, args: Record<string, unknown> = {}) {
  const names = Object.keys(args);
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: user })]);
    await tx.exec('set local role authenticated');
    const { rows } = await tx.query<{ r: unknown }>(`select public.${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(', ')}) as r`, names.map((n) => args[n]));
    return rows[0].r;
  });
}

let opening: Promise<Backend> | undefined;
export const openPractice = () => (opening ??= open().catch((e) => { opening = undefined; throw e; }));
async function open(): Promise<Backend> {
  const stored = await claim();
  let ready = false;
  if (stored && built()) {
    try { db = await boot(STORE); ready = (await db.query<{ ok: boolean }>("select to_regclass('public.pulses') is not null as ok")).rows[0].ok; } catch { /* rebuild below */ }
    if (!ready) await db?.close().catch(() => {});
  }
  if (!ready) {
    // Build in memory, where it's quick, then store the finished town in one go.
    db = await boot();
    await db.exec(shim);
    for (const f of Object.keys(files).sort()) await db.exec(files[f]);
    setMe(await seed(call));
    if (stored) {
      try {
        const town = await db.dumpDataDir('none');
        await wipe();
        const kept = await boot(STORE, town);
        await db.close(); db = kept; built(true);
      } catch (e) { console.warn('Practice town will not survive a refresh.', e); }
    }
  } else { try { me = localStorage.getItem(WHO) ?? ''; } catch { /* fine */ } }
  if (!me) setMe(crypto.randomUUID());
  return {
    known: async () => true,
    rpc: async (fn, args) => {
      const r = await call(me, fn, args);
      if (!/^(get_view|my_exchanges|lookup_invitation|create_return_key)$/.test(fn)) listeners.forEach((l) => l());
      return r;
    },
    watch: (_id, onChange) => { listeners.add(onChange); return () => { listeners.delete(onChange); }; },
  };
}

export async function personas(exchange: string): Promise<{ list: Persona[]; me: string }> {
  await openPractice();
  const { rows } = await db.query<Persona>('select min(d.user_id::text) user_id, p.name from public.participants p join public.participant_devices d on d.participant_id = p.id where p.exchange_id = $1 group by p.id, p.name, p.joined_at order by p.joined_at', [exchange]);
  return { list: rows, me };
}
/** Walk in as somebody new, with this exchange's code in hand. */
export async function newGuest(exchange: string) {
  const { rows } = await db.query<{ code: string }>('select code from public.exchanges where id = $1', [exchange]);
  setMe(crypto.randomUUID());
  window.location.hash = `/join/${rows[0].code}`;
}
export function become(user: string | null) { setMe(user ?? crypto.randomUUID()); listeners.forEach((l) => l()); }
export async function startOver() {
  built(false);
  window.location.hash = '/'; window.location.reload();
}
