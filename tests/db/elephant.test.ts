import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Gift, View } from '../../src/lib/types';
import { option } from '../../src/lib/rules';
import { town, type Town } from './harness';

let t: Town;
beforeAll(async () => { t = await town(); }, 60000);
afterAll(() => t?.stop());

const gift = (name: string) => ({ name, description: '', hint: `psst ${name}`, category: 'home', value: 20, vibe: null, image: null, wrap: 1 });
async function game(n: number, rules: Record<string, unknown> = {}) {
  const p = await t.party('elephant', n, { rules: { max_players: 30, host_assist: false, ...rules } });
  for (const [i, u] of p.users.entries()) await t.call(u, 'save_gift', p.id, gift(`G${i}`));
  await t.call(p.users[0], 'start_game', p.id);
  const view = (i = 0) => p.view(i) as Promise<View>;
  const user = (who: string | null) => p.users[p.me.indexOf(who!)];
  const move = async (kind: string, g: string | null = null) => { const v = await view(); await t.call(user(v.game!.active_id), 'elephant_move', p.id, kind, g, v.game!.version); return view(); };
  const pile = (v: View) => v.gifts.filter((g) => !g.holder_id);
  const open = async () => move('open', pile(await view())[0].id);
  return { ...p, view, move, open, pile, user };
}
const of = (v: View, who: string) => v.gifts.find((g) => g.holder_id === who)!;

describe('wrapped gifts', () => {
  it('keeps contents and givers secret until opened', async () => {
    const p = await t.party('elephant', 3);
    await expect(t.call(p.users[0], 'start_game', p.id)).rejects.toThrow(/haven’t added/);
    for (const [i, u] of p.users.entries()) await t.call(u, 'save_gift', p.id, gift(`G${i}`));
    const v = (await p.view(1)) as View;
    expect(v.gifts.length).toBe(3);
    expect(v.gifts.filter((g) => g.detail).map((g) => g.detail!.name)).toEqual(['G1']);
    expect((await t.as(p.users[0], 'select name from gift_details')).length).toBe(1); // hosts can't peek either
    await expect(t.call(p.users[0], 'edit_exchange', p.id, { rules: { max_players: 9, wrapped: false } })).rejects.toThrow(/stay wrapped/);
  });
  it('shows everything on an open shelf, and refuses odd images', async () => {
    const p = await t.party('elephant', 2, { rules: { wrapped: false } });
    await t.call(p.users[1], 'save_gift', p.id, gift('Goose'));
    expect(((await p.view(0)) as View).gifts[0].detail!.name).toBe('Goose');
    await expect(t.call(p.users[1], 'save_gift', p.id, { ...gift('x'), image: 'https://evil.example/a.png' })).rejects.toThrow();
  });
});

describe('play', () => {
  it('runs start to finish with a last swap for the first player', async () => {
    const g = await game(3);
    let v = await g.open(); v = await g.open(); v = await g.open();
    const first = v.game!.order[0];
    expect(v.game).toMatchObject({ phase: 'final', active_id: first });
    await expect(g.move('open', v.gifts[0].id)).rejects.toThrow();
    const mine = of(v, first).id, target = of(v, v.game!.order[2]).id;
    v = await g.move('swap', target);
    expect(of(v, first).id).toBe(target); expect(of(v, v.game!.order[2]).id).toBe(mine);
    expect(v.exchange.status).toBe('finished'); expect(v.game!.active_id).toBeNull();
  });
  it('ends at once without the last-turn rule', async () => {
    const g = await game(2, { final_turn: false });
    await g.open(); expect((await g.open()).exchange.status).toBe('finished');
  });
  it('passes the choice to whoever was robbed, then moves on', async () => {
    const g = await game(3);
    let v = await g.open(); const [a, b, c] = v.game!.order, prize = of(v, a).id;
    v = await g.move('steal', prize);
    expect(of(v, b).id).toBe(prize); expect(v.game).toMatchObject({ active_id: a, turn: 1 });
    await expect(g.move('steal', prize)).rejects.toThrow(/only just stolen/); // no immediate steal-back
    v = await g.open(); expect(v.game).toMatchObject({ active_id: c, turn: 2, hot: [] });
    v = await g.move('steal', prize); expect(of(v, c).id).toBe(prize); // fair game again next turn
  });
  it('allows steal-backs and freezes gifts when told to', async () => {
    const g = await game(3, { steal_backs: true, max_steals: 2 });
    let v = await g.open(); const prize = v.gifts.find((x) => x.holder_id)!.id;
    await g.move('steal', prize); v = await g.move('steal', prize);
    expect(v.gifts.find((x) => x.id === prize)!.steals).toBe(2);
    await expect(g.move('steal', prize)).rejects.toThrow(/frozen/);
  });
  it('never freezes with freezing off', async () => {
    const g = await game(2, { steal_backs: true, max_steals: 1, freeze: false });
    const v = await g.open(), prize = v.gifts.find((x) => x.holder_id)!.id;
    for (let i = 0; i < 5; i++) await g.move('steal', prize);
    expect((await g.view()).gifts.find((x) => x.id === prize)!.steals).toBe(5);
  });
  it('turns away people out of turn, unless the host is helping', async () => {
    const g = await game(3);
    const v = await g.view(), other = g.user(v.game!.order[1]);
    await expect(t.call(other, 'elephant_move', g.id, 'open', v.gifts[0].id, 1)).rejects.toThrow(/isn’t your turn/);
    const h = await game(4, { host_assist: true });
    for (let i = 0; i < 4; i++) { const w = await h.view(); await t.call(h.users[0], 'elephant_move', h.id, 'open', h.pile(w)[0].id, w.game!.version); }
    expect((await h.view()).moves.filter((m) => m.by_host).length).toBe(3);
  });
  it('lets the host send someone to the back, and put it all back', async () => {
    const g = await game(3); let v = await g.view(); const [a, b, c] = v.game!.order;
    await t.call(g.users[0], 'elephant_move', g.id, 'skip', null, 1);
    v = await g.view(); expect(v.game!.order).toEqual([b, c, a]); expect(v.game!.active_id).toBe(b);
    await g.open(); await t.call(g.users[0], 'reset_exchange', g.id);
    v = await g.view(); expect(v.exchange.status).toBe('open'); expect(v.gifts.every((x) => !x.opened && !x.holder_id)).toBe(true); expect(v.moves).toEqual([]);
  });
  it('lets exactly one of many simultaneous moves through', async () => {
    const g = await game(6);
    const v = await g.view(), u = g.user(v.game!.active_id);
    const r = await Promise.allSettled(v.gifts.flatMap((x) => [x, x]).map((x) => t.call(u, 'elephant_move', g.id, 'open', x.id, v.game!.version)));
    expect(r.filter((x) => x.status === 'fulfilled').length).toBe(1);
    for (const x of r) if (x.status === 'rejected') expect(String(x.reason)).toMatch(/Someone moved just before you/);
    const after = await g.view();
    expect(after.gifts.filter((x) => x.holder_id).length).toBe(1); expect(after.moves.length).toBe(1);
  });
  it('agrees with the hints shown in the browser, over random games', async () => {
    for (const rules of [{ max_steals: 1 }, { max_steals: 2, steal_backs: true }, { freeze: false }]) {
      const g = await game(5, rules);
      for (let step = 0; step < 60; step++) {
        const v = await g.view();
        if (v.game!.phase === 'done') break;
        const actor = g.user(v.game!.active_id);
        const legal: [Gift, string][] = [];
        for (const x of v.gifts) {
          const o = option(x, v);
          if (o.act) legal.push([x, o.act]);
          else await expect(t.call(actor, 'elephant_move', g.id, x.holder_id ? (v.game!.phase === 'final' ? 'swap' : 'steal') : 'open', x.id, v.game!.version)).rejects.toThrow();
        }
        // Lean toward stealing, but let the game end.
        const steals = legal.filter(([, a]) => a === 'steal'), pick = steals.length && step % 3 ? steals[step % steals.length] : legal.find(([, a]) => a !== 'steal');
        if (pick) await t.call(actor, 'elephant_move', g.id, pick[1], pick[0].id, v.game!.version);
        else await t.call(actor, 'elephant_move', g.id, 'keep', null, v.game!.version);
      }
      const end = await g.view();
      expect(end.game!.phase).toBe('done');
      expect(new Set(end.gifts.map((x) => x.holder_id))).toEqual(new Set(g.me));
    }
  });
});
