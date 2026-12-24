import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';

const freePort = () => new Promise<number>((ok) => { const s = createServer().listen(0, () => { const { port } = s.address() as { port: number }; s.close(() => ok(port)); }); });

/** A throwaway Postgres with our real migrations in it. */
export async function town() {
  const dir = mkdtempSync(join(tmpdir(), 'tinselby-pg-'));
  const port = await freePort();
  const server = new EmbeddedPostgres({ databaseDir: join(dir, 'data'), user: 'postgres', password: 'pw', port, persistent: false, initdbFlags: ['--encoding=UTF8', '--locale=C'], onLog: () => {}, onError: () => {} });
  await server.initialise(); await server.start();
  const pool = new pg.Pool({ host: 'localhost', port, user: 'postgres', password: 'pw', database: 'postgres', max: 16 });
  pool.on('error', () => {});
  await pool.query(readFileSync('src/data/shim.sql', 'utf8'));
  for (const f of readdirSync('supabase/migrations').sort()) await pool.query(readFileSync(`supabase/migrations/${f}`, 'utf8'));

  /** Run SQL the way a browser would: as a signed-in user, under row level security. */
  async function as(user: string | null, sql: string, args: unknown[] = [], role = 'authenticated') {
    const c = await pool.connect();
    try {
      await c.query('begin');
      await c.query("select set_config('request.jwt.claims', $1, true)", [user ? JSON.stringify({ sub: user }) : '']);
      await c.query(`set local role ${role}`);
      const r = await c.query(sql, args);
      await c.query('commit');
      return r.rows;
    } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
  }
  const call = async (user: string, fn: string, ...args: unknown[]) =>
    (await as(user, `select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(', ')}) as r`, args.map((a) => (a && typeof a === 'object' ? JSON.stringify(a) : a))))[0].r;

  const profile = (name: string) => ({ name, blurb: '', email: `${name.toLowerCase()}@example.com`, villager: 'fox', scarf: 'plum' });
  const soon = (d: number) => new Date(Date.now() + d * 864e5).toISOString();
  /** Creates an exchange; users[0] hosts. */
  async function party(kind: 'santa' | 'elephant', n: number, extra: Record<string, unknown> = {}) {
    const users = Array.from({ length: n }, () => randomUUID());
    const id: string = await call(users[0], 'create_exchange', { kind, name: 'Test party', event_at: soon(10), register_by: soon(5), budget_min: 10, budget_max: 30, currency: 'USD', rules: { max_players: 30 }, host: profile('P0'), host_plays: true, ...extra });
    const { code } = (await call(users[0], 'get_view', id)).exchange;
    for (let i = 1; i < n; i++) await call(users[i], 'join_exchange', code, profile(`P${i}`));
    const view = (i: number) => call(users[i], 'get_view', id);
    const me = await Promise.all(users.map((u) => call(u, 'get_view', id).then((v) => v.me as string)));
    return { id, code: code as string, users, me, view };
  }
  const stop = async () => { await pool.end(); await server.stop(); try { rmSync(dir, { recursive: true, force: true }); } catch { /* Windows may still hold a file */ } };
  return { pool, as, call, party, profile, soon, stop };
}
export type Town = Awaited<ReturnType<typeof town>>;
