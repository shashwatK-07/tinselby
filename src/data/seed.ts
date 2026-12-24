import type { GiftDraft, Kind, Profile, Section, View } from '../lib/types';

type Call = (user: string, fn: string, args?: Record<string, unknown>) => Promise<unknown>;
const at = (days: number, hour = 19) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(hour, 0, 0, 0); return d.toISOString(); };

const FOLK: [string, Profile['villager'], Profile['scarf'], string][] = [
  ['Ada', 'fox', 'midnight', 'Makes too much soup.'], ['Noor', 'cat', 'plum', 'Will trade cookies for book tips.'], ['Theo', 'bear', 'butter', 'Cold hands, warm heart.'],
  ['Mina', 'robin', 'evergreen', 'First to arrive, last to leave.'], ['Jonah', 'penguin', 'cranberry', 'Here for the snacks.'], ['Wes', 'gingerbread', 'sage', 'Owns eleven mugs.'],
];
type Lists = Partial<{ [K in 'tastes' | 'wishes' | 'limits']: Section<K>['data'] }>;
const LISTS: Record<string, Lists> = {
  Ada: { tastes: { categories: ['tech', 'gaming', 'books'], interests: ['synths', 'pixel art'], colors: ['navy'], brands: [] }, wishes: { items: [{ title: 'A mechanical keyboard wrist rest', link: '', note: 'Walnut would be lovely' }] }, limits: { dislikes: ['scented candles'], owned: ['noise-cancelling headphones'] } },
  Noor: { tastes: { categories: ['books', 'coffee', 'art'], interests: ['bouldering', 'crosswords'], colors: ['forest green', 'rust'], brands: ['Moleskine'] }, wishes: { items: [{ title: 'The Hobbit, illustrated edition', link: '', note: 'Hardcover if you can find it' }, { title: 'A nice insulated coffee mug', link: '', note: '' }, { title: 'Something related to Formula 1', link: '', note: 'Surprise me!' }] }, limits: { dislikes: ['nuts (allergy)'], owned: ['a French press'] } },
  Theo: { tastes: { categories: ['sports', 'food', 'clothing'], interests: ['trail running', 'sourdough'], colors: ['mustard'], brands: [] }, wishes: { items: [{ title: 'Warm running gloves', link: '', note: 'Size large' }, { title: 'A jar of really good honey', link: '', note: '' }] } },
  Mina: { tastes: { categories: ['art', 'home', 'experiences'], interests: ['linocut', 'houseplants'], colors: ['terracotta'], brands: [] }, wishes: { items: [{ title: 'Lino carving tools', link: '', note: '' }, { title: 'A strange little vase', link: '', note: 'The stranger the better' }] }, limits: { dislikes: ['gift cards'], owned: [] } },
  Jonah: { tastes: { categories: ['food', 'gaming'], interests: ['board games', 'hot sauce'], colors: [], brands: [] } },
  Wes: { tastes: { categories: ['coffee', 'home', 'books'], interests: ['jazz records', 'mugs'], colors: ['cream'], brands: [] }, wishes: { items: [{ title: 'A twelfth mug', link: '', note: 'Handmade if possible' }] } },
};
const GIFTS: Omit<GiftDraft, 'image'>[] = [
  { name: 'A ceramic goose', description: 'Stares at you. Holds umbrellas.', hint: 'Fragile, like my ego', category: 'home', value: 18, vibe: 'funny', wrap: 3 },
  { name: 'Illustrated bird atlas', description: 'Big enough to be furniture.', hint: 'Heavier than it looks', category: 'books', value: 28, vibe: 'desirable', wrap: 1 },
  { name: 'Tiny desk synthesizer', description: 'Eight keys, endless regrets.', hint: 'It hums if you shake it', category: 'tech', value: 30, vibe: 'desirable', wrap: 0 },
  { name: 'Banana slicer', description: 'It slices bananas.', hint: 'You’ll use it once', category: 'home', value: 11, vibe: 'funny', wrap: 6 },
  { name: 'Hot sauce flight', description: 'Five bottles, in order of danger.', hint: 'Keep away from eyes', category: 'food', value: 24, vibe: 'practical', wrap: 5 },
  { name: 'Hand-thrown coffee mug', description: 'Slightly wonky, very charming.', hint: 'Not a sweater', category: 'coffee', value: 22, vibe: 'practical', wrap: 2 },
];

/** Two half-finished exchanges to wander into. Returns the first villager's id. */
export async function seed(call: Call): Promise<string> {
  const users = FOLK.map(() => crypto.randomUUID());
  const profile = (i: number): Profile => ({ name: FOLK[i][0], villager: FOLK[i][1], scarf: FOLK[i][2], blurb: FOLK[i][3], email: '' });
  const party = async (kind: Kind, name: string, description: string, theme: string, days: number, rules: object) => {
    const id = (await call(users[0], 'create_exchange', { p: { kind, name, description, theme, currency: 'USD', budget_min: 15, budget_max: 30, event_at: at(days), register_by: at(days - 4, 23), rules, host: profile(0), host_plays: true } })) as string;
    const { code } = ((await call(users[0], 'get_view', { p_exchange: id })) as View).exchange;
    for (let i = 1; i < users.length; i++) await call(users[i], 'join_exchange', { p_code: code, p_profile: profile(i) });
    for (const [i, u] of users.entries()) for (const [section, data] of Object.entries(LISTS[FOLK[i][0]]))
      await call(u, 'save_section', { p_exchange: id, p_section: section, p_data: data, p_visibility: kind === 'elephant' ? 'me' : section === 'tastes' ? 'everyone' : 'santa', p_from: null });
    return id;
  };
  const santa = await party('santa', 'Maple Street Secret Santa', 'Mulled something, mince pies, and strictly no socks.', 'Handmade or secondhand', 9, { max_players: 20 });
  await call(users[0], 'draw_names', { p_exchange: santa, p_confirm: null });
  await call(users[0], 'reveal_names', { p_exchange: santa });

  const table = await party('elephant', 'The Office Trunk Show', 'One gift each. No tears. Some tears.', '', 6, { max_players: 12, max_steals: 2 });
  for (const [i, u] of users.entries()) await call(u, 'save_gift', { p_exchange: table, p: { ...GIFTS[i], image: null } });
  await call(users[0], 'start_game', { p_exchange: table });
  const look = async () => (await call(users[0], 'get_view', { p_exchange: table })) as View;
  const move = async (kind: string, gift: string, v: View) => call(users[0], 'elephant_move', { p_exchange: table, p_kind: kind, p_gift: gift, p_version: v.game!.version });
  let v = await look(); await move('open', v.gifts.find((g) => !g.holder_id)!.id, v);
  v = await look(); await move('open', v.gifts.find((g) => !g.holder_id)!.id, v);
  v = await look(); await move('steal', v.gifts.find((g) => g.holder_id)!.id, v);
  return users[0];
}
