import type { Gift, View } from './types';

/**
 * Explains the White Elephant rules to the player. The database makes the real
 * decision (see elephant_move in supabase/migrations); this only decides what
 * to light up and what to say about the rest.
 */
export type Option = { act: 'open' | 'steal' | 'swap' | null; why: string };

export const heldBy = (gifts: Gift[], who: string | null) => gifts.find((g) => who !== null && g.holder_id === who);
export const frozen = (g: Gift, v: View) => !!v.exchange.rules.freeze && g.steals >= (v.exchange.rules.max_steals ?? 3);
export const stealsLeft = (g: Gift, v: View) => (v.exchange.rules.freeze ? Math.max(0, (v.exchange.rules.max_steals ?? 3) - g.steals) : null);

export function option(g: Gift, v: View): Option {
  const game = v.game;
  if (!game || game.phase === 'done' || !game.active_id) return { act: null, why: 'The game is over.' };
  const holder = v.people.find((p) => p.id === g.holder_id);
  if (game.phase === 'turns' && !g.holder_id) return { act: 'open', why: 'Still wrapped and up for grabs.' };
  if (g.holder_id === game.active_id) return { act: null, why: 'Already in your hands.' };
  if (!holder) return { act: null, why: 'Nobody has this one.' };
  if (frozen(g, v)) return { act: null, why: `Frozen. It stays with ${holder.name}.` };
  if (!v.exchange.rules.steal_backs && game.hot.includes(g.id)) return { act: null, why: 'Just stolen. Safe until the next turn.' };
  return { act: game.phase === 'final' ? 'swap' : 'steal', why: `${holder.name} has this. Not for long?` };
}

export const mayAct = (v: View) => !!v.game?.active_id && v.game.phase !== 'done' && (v.game.active_id === v.me || (v.is_host && !!v.exchange.rules.host_assist));
