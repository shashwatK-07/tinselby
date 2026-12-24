import type { Api, View, Invitation, Summary } from '../lib/types';

/** How a backend runs one of our Postgres functions. */
export interface Backend {
  rpc(fn: string, args?: Record<string, unknown>): Promise<unknown>;
  watch(exchange: string, onChange: () => void): () => void;
  /** false when nobody has signed in yet, so there is nothing to list */
  known(): Promise<boolean>;
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const liveAvailable = !!(url && key);
const FLAG = 'tinselby.practice';
const flag = () => { try { return sessionStorage.getItem(FLAG) === '1'; } catch { return false; } };
export const practising = !liveAvailable || flag();
export function setPractice(on: boolean) {
  try { if (on) sessionStorage.setItem(FLAG, '1'); else sessionStorage.removeItem(FLAG); } catch { /* storage blocked */ }
  window.location.hash = '/'; window.location.reload();
}

let loading: Promise<Backend> | undefined;
const backend = () => (loading ??= (practising ? import('./practice').then((m) => m.openPractice()) : import('./live').then((m) => m.openLive(url!, key!)))
  .catch((e) => { loading = undefined; throw e; }));
const rpc = async <T,>(fn: string, args?: Record<string, unknown>) => (await (await backend()).rpc(fn, args)) as T;

export const api: Api = {
  mode: practising ? 'practice' : 'live',
  mine: async () => ((await (await backend()).known()) ? rpc<Summary[]>('my_exchanges') : []),
  view: (id) => rpc<View>('get_view', { p_exchange: id }),
  watch: (id, onChange) => {
    let stop = () => {}, over = false;
    backend().then((b) => { if (!over) stop = b.watch(id, onChange); }).catch(() => {});
    return () => { over = true; stop(); };
  },
  create: (p) => rpc('create_exchange', { p }),
  edit: (id, p) => rpc('edit_exchange', { p_exchange: id, p }),
  lookup: (code) => rpc<Invitation>('lookup_invitation', { p_code: code }),
  join: (code, p) => rpc('join_exchange', { p_code: code, p_profile: p }),
  saveProfile: (id, p) => rpc('save_profile', { p_exchange: id, p }),
  saveSection: (id, section, data, visibility, from) => rpc('save_section', { p_exchange: id, p_section: section, p_data: data, p_visibility: visibility, p_from: from }),
  leave: (id, who) => rpc('remove_participant', { p_exchange: id, p_participant: who }),
  setExclusion: (id, a, b, on) => rpc('set_exclusion', { p_exchange: id, p_a: a, p_b: b, p_on: on }),
  newCode: (id) => rpc('rotate_code', { p_exchange: id }),
  destroy: (id) => rpc('delete_exchange', { p_exchange: id }),
  draw: (id, confirm) => rpc('draw_names', { p_exchange: id, p_confirm: confirm ?? null }),
  reveal: (id) => rpc('reveal_names', { p_exchange: id }),
  openPresent: (id) => rpc('open_present', { p_exchange: id }),
  saveCost: (id, amount, stage) => rpc('save_cost', { p_exchange: id, p_amount: amount, p_stage: stage }),
  saveGift: (id, p) => rpc('save_gift', { p_exchange: id, p }),
  startGame: (id) => rpc('start_game', { p_exchange: id }),
  move: (id, kind, gift, version) => rpc('elephant_move', { p_exchange: id, p_kind: kind, p_gift: gift, p_version: version }),
  resetGame: (id) => rpc('reset_exchange', { p_exchange: id }),
  returnKey: (id) => rpc('create_return_key', { p_exchange: id }),
  redeemKey: (k) => rpc('redeem_return_key', { p_key: k }),
};
