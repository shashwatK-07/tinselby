import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { town, type Town } from './harness';

let t: Town;
beforeAll(async () => { t = await town(); }, 60000);
afterAll(() => t?.stop());

const pairs = async (id: string) => (await t.pool.query('select giver_id g, recipient_id r from assignments where exchange_id = $1', [id])).rows as { g: string; r: string }[];

describe('joining', () => {
  it('makes unguessable, readable codes and accepts sloppy typing', async () => {
    const p = await t.party('santa', 2);
    expect(p.code).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    expect((await t.call(randomUUID(), 'lookup_invitation', p.code.toLowerCase().replace('-', ' '))).id).toBe(p.id);
    await expect(t.call(randomUUID(), 'lookup_invitation', 'NOPE-NOPE')).rejects.toThrow(/No exchange has that code/);
  });
  it('refuses twins, latecomers and crowds, and is idempotent for one person', async () => {
    const p = await t.party('santa', 2);
    await expect(t.call(randomUUID(), 'join_exchange', p.code, t.profile('p1'))).rejects.toThrow(/already a p1/);
    expect(await t.call(p.users[1], 'join_exchange', p.code, t.profile('Again'))).toBe(p.id);
    await t.call(p.users[0], 'edit_exchange', p.id, { rules: { max_players: 2 } });
    await expect(t.call(randomUUID(), 'join_exchange', p.code, t.profile('Z'))).rejects.toThrow(/full/);
    await t.call(p.users[0], 'edit_exchange', p.id, { rules: { max_players: 9 }, register_by: t.soon(-1) });
    await expect(t.call(randomUUID(), 'join_exchange', p.code, t.profile('Z'))).rejects.toThrow(/closed/);
  });
  it('kills the old code when a new one is made', async () => {
    const p = await t.party('santa', 2);
    const next = await t.call(p.users[0], 'rotate_code', p.id);
    expect(next).not.toBe(p.code);
    await expect(t.call(randomUUID(), 'lookup_invitation', p.code)).rejects.toThrow();
  });
});

describe('the draw', () => {
  it('gives everyone one gift to buy and one to receive, never their own', async () => {
    for (const n of [3, 4, 7, 15]) {
      const p = await t.party('santa', n);
      for (let k = 0; k < 8; k++) {
        await t.call(p.users[0], 'draw_names', p.id, null);
        const a = await pairs(p.id);
        expect(a.length).toBe(n);
        expect(new Set(a.map((x) => x.g))).toEqual(new Set(p.me));
        expect(new Set(a.map((x) => x.r))).toEqual(new Set(p.me));
        expect(a.every((x) => x.g !== x.r)).toBe(true);
      }
    }
  });
  it('is fair: all 9 pairings of four people turn up about equally often', async () => {
    const p = await t.party('santa', 4);
    const seen = new Map<string, number>();
    const rounds = 900;
    const rows = (await t.pool.query('select private.pair_up($1) r from generate_series(1, $2)', [p.id, rounds])).rows as { r: string[] }[];
    for (const { r } of rows) { const key = p.me.map((g) => p.me.indexOf(r[r.lastIndexOf(g) - 4])).join(''); seen.set(key, (seen.get(key) ?? 0) + 1); }
    expect(seen.size).toBe(9);
    const chi = [...seen.values()].reduce((s, o) => s + (o - rounds / 9) ** 2 / (rounds / 9), 0);
    expect(chi).toBeLessThan(33); // 8 degrees of freedom, p ~ 0.00006
  });
  it('keeps couples apart, both ways', async () => {
    const p = await t.party('santa', 6);
    for (const [a, b] of [[0, 1], [2, 3], [4, 5]]) await t.call(p.users[0], 'set_exclusion', p.id, p.me[a], p.me[b], true);
    for (let k = 0; k < 25; k++) {
      await t.call(p.users[0], 'draw_names', p.id, null);
      for (const { g, r } of await pairs(p.id)) expect(p.me.indexOf(g) >> 1).not.toBe(p.me.indexOf(r) >> 1);
    }
  });
  it('finds the needle when only a single ring of pairs is allowed', async () => {
    const n = 11, p = await t.party('santa', n);
    // Allow only neighbours on a ring: 2 long cycles exist, blind luck finds one about never.
    await t.pool.query('insert into exclusions select $1, least(a.id, b.id), greatest(a.id, b.id) from unnest($2::uuid[]) with ordinality a(id, i), unnest($2::uuid[]) with ordinality b(id, j) where i < j and j - i not in (1, $3)', [p.id, p.me, n - 1]);
    await t.call(p.users[0], 'draw_names', p.id, null);
    for (const { g, r } of await pairs(p.id)) expect([1, n - 1]).toContain(Math.abs(p.me.indexOf(g) - p.me.indexOf(r)));
  });
  it('says so when it is impossible, and saves nothing', async () => {
    const p = await t.party('santa', 3);
    await t.call(p.users[0], 'set_exclusion', p.id, p.me[0], p.me[1], true);
    await expect(t.call(p.users[0], 'draw_names', p.id, null)).rejects.toThrow(/keep-apart/);
    expect(await pairs(p.id)).toEqual([]);
    expect((await p.view(0)).exchange.status).toBe('open');
  });
  it('can be reshuffled before the reveal, and needs the typed name after it', async () => {
    const p = await t.party('santa', 5), host = p.users[0];
    await expect(t.call(host, 'reveal_names', p.id)).rejects.toThrow(/Draw the names first/);
    await t.call(host, 'draw_names', p.id, null); await t.call(host, 'draw_names', p.id, null);
    await t.call(host, 'reveal_names', p.id);
    const before = await pairs(p.id);
    await expect(t.call(host, 'draw_names', p.id, null)).rejects.toThrow(/already out/);
    await expect(t.call(host, 'draw_names', p.id, 'wrong')).rejects.toThrow(/already out/);
    await expect(t.call(host, 'reset_exchange', p.id)).rejects.toThrow();
    expect(await pairs(p.id)).toEqual(before);
    await t.call(host, 'draw_names', p.id, 'Test party');
    expect((await p.view(0)).exchange.status).toBe('drawn');
  });
  it('needs three people and the host', async () => {
    const p = await t.party('santa', 2);
    await expect(t.call(p.users[0], 'draw_names', p.id, null)).rejects.toThrow(/at least three/);
    const q = await t.party('santa', 3);
    for (const [fn, ...a] of [['draw_names', null], ['reveal_names'], ['reset_exchange'], ['rotate_code'], ['delete_exchange'], ['edit_exchange', { name: 'Mine now' }], ['set_exclusion', q.me[0], q.me[1], true], ['remove_participant', q.me[0]]] as [string, ...unknown[]][])
      await expect(t.call(q.users[1], fn, q.id, ...a), fn).rejects.toThrow(/Only the host/);
  });
  it('goes back in the hat if someone is removed after drawing', async () => {
    const p = await t.party('santa', 4);
    await t.call(p.users[0], 'draw_names', p.id, null);
    await t.call(p.users[0], 'remove_participant', p.id, p.me[3]);
    expect((await p.view(0)).exchange.status).toBe('open');
    expect(await pairs(p.id)).toEqual([]);
  });
});

describe('secrets', () => {
  it('shows a pairing to its giver only, and only after the reveal', async () => {
    const p = await t.party('santa', 5);
    await t.call(p.users[0], 'draw_names', p.id, null);
    for (const u of p.users) expect(await t.as(u, 'select * from assignments')).toEqual([]);
    await t.call(p.users[0], 'reveal_names', p.id);
    for (const [i, u] of p.users.entries()) {
      const rows = await t.as(u, 'select giver_id from assignments');
      expect(rows).toEqual([{ giver_id: p.me[i] }]);
      expect((await p.view(i)).assignment.recipient_id).not.toBe(p.me[i]);
    }
    expect((await p.view(0)).desk).toMatchObject({ drawn: 5, opened: 0 });
    await t.call(p.users[2], 'open_present', p.id);
    expect((await p.view(0)).desk.opened).toBe(1);
    expect((await p.view(1)).desk).toBeNull();
  });
  it('honours every wishlist audience', async () => {
    const p = await t.party('santa', 4), host = p.users[0], author = 1;
    const seen = async (i: number) => (await p.view(i)).sections.filter((s: { participant_id: string }) => s.participant_id === p.me[author]).length;
    const post = (v: string, from: string | null = null) => t.call(p.users[author], 'save_section', p.id, 'wishes', { items: [{ title: 'Mug', link: 'javascript:alert(1)', note: '' }] }, v, from);
    await t.call(host, 'draw_names', p.id, null);
    const santa = p.me.indexOf((await pairs(p.id)).find((a) => a.r === p.me[author])!.g);
    const table = async () => Promise.all([0, 1, 2, 3].map(seen));

    await post('santa'); expect(await table()).toEqual([0, 1, 0, 0]); // drawn but not handed out
    await t.call(host, 'reveal_names', p.id);
    expect(await table()).toEqual([0, 1, 2, 3].map((i) => (i === author || i === santa ? 1 : 0)));
    await post('host'); expect(await table()).toEqual([1, 1, 0, 0]);
    await post('everyone'); expect(await table()).toEqual([1, 1, 1, 1]);
    await post('date', t.soon(1)); expect(await table()).toEqual([0, 1, 0, 0]);
    await post('date', t.soon(-1)); expect(await table()).toEqual([1, 1, 1, 1]);
    await expect(post('date')).rejects.toThrow(/Pick the day/);
    await expect(post('me')).rejects.toThrow(/doesn’t apply/);
    expect((await p.view(author)).sections[0].data.items[0].link).toBe(''); // only web links survive
  });
  it('shows emails to their owner and the host', async () => {
    const p = await t.party('santa', 3);
    expect((await p.view(0)).emails.length).toBe(3);
    expect((await p.view(1)).emails).toEqual([{ participant_id: p.me[1], email: 'p1@example.com' }]);
  });
  it('is invisible to strangers and signed-out visitors, and read-only to everyone', async () => {
    const p = await t.party('santa', 3), stranger = randomUUID();
    await t.call(p.users[0], 'draw_names', p.id, null); await t.call(p.users[0], 'reveal_names', p.id);
    const tables = ['exchanges', 'participants', 'participant_devices', 'participant_emails', 'preferences', 'exclusions', 'assignments', 'gift_costs', 'gifts', 'gift_details', 'games', 'moves', 'pulses'];
    for (const x of tables) {
      expect(await t.as(stranger, `select * from ${x}`), x).toEqual([]);
      await expect(t.as(null, `select * from ${x}`, [], 'anon'), x).rejects.toThrow(/permission denied/);
      for (const sql of [`delete from ${x}`, `insert into ${x} default values`]) await expect(t.as(p.users[0], sql), sql).rejects.toThrow(/permission denied/);
    }
    await expect(t.as(p.users[0], "update exchanges set status = 'open'")).rejects.toThrow(/permission denied/);
    await expect(t.as(p.users[0], 'select * from return_keys')).rejects.toThrow(/permission denied/);
    await expect(t.as(p.users[0], 'select private.pair_up($1)', [p.id])).rejects.toThrow(/permission denied/);
    await expect(t.as(null, 'select public.my_exchanges()', [], 'anon')).rejects.toThrow(/permission denied/);
    await expect(t.call(stranger, 'get_view', p.id)).rejects.toThrow(/not part of this/);
    await expect(t.call(stranger, 'open_present', p.id)).rejects.toThrow(/not part of this/);
  });
  it('moves someone to a new device exactly once', async () => {
    const p = await t.party('santa', 3), phone = randomUUID();
    const old = await t.call(p.users[1], 'create_return_key', p.id), key = await t.call(p.users[1], 'create_return_key', p.id);
    await expect(t.call(phone, 'redeem_return_key', old)).rejects.toThrow(/already been used/);
    await expect(t.call(p.users[2], 'redeem_return_key', key)).rejects.toThrow(/someone else/);
    expect(await t.call(phone, 'redeem_return_key', key)).toBe(p.id);
    expect((await t.call(phone, 'get_view', p.id)).me).toBe(p.me[1]);
    await expect(t.call(randomUUID(), 'redeem_return_key', key)).rejects.toThrow(/already been used/);
  });
  it('gives the host totals only once three people have answered', async () => {
    const p = await t.party('santa', 4);
    await t.call(p.users[0], 'draw_names', p.id, null); await t.call(p.users[0], 'reveal_names', p.id);
    await t.call(p.users[1], 'save_cost', p.id, 12, 'bought'); await t.call(p.users[2], 'save_cost', p.id, 50, 'wrapped');
    expect((await p.view(0)).desk.spending).toMatchObject({ count: 2, avg: null, high: null, wrapped: 1 });
    await t.call(p.users[3], 'save_cost', p.id, 28, 'looking');
    expect((await p.view(0)).desk.spending).toMatchObject({ count: 3, avg: 30, low: 12, high: 50, inside: 2 });
    expect((await p.view(0)).cost).toBeNull();
  });
});
