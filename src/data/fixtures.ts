import type { CategoryIcon } from '../pixel/sprites';
import type { Api, Section, Summary, View, Villager } from '../lib/types';

/** Mock data for the screen prototype. */
const day = 864e5;
const at = (d: number) => new Date(Date.now() + d * day + 5 * 36e5).toISOString();
const p = (id: string, name: string, villager: Villager['villager'], scarf: Villager['scarf'], blurb: string, x: Partial<Villager> = {}): Villager =>
  ({ id, name, villager, scarf, blurb, is_host: false, playing: true, has_list: true, has_gift: true, ...x });
const people = [
  p('ada', 'Ada', 'fox', 'midnight', 'Makes too much soup.', { is_host: true }),
  p('noor', 'Noor', 'cat', 'plum', 'Will trade cookies for book tips.'),
  p('theo', 'Theo', 'bear', 'butter', 'Cold hands, warm heart.'),
  p('mina', 'Mina', 'robin', 'evergreen', 'First to arrive, last to leave.'),
  p('jonah', 'Jonah', 'penguin', 'cranberry', '', { has_list: false }),
  p('wes', 'Wes', 'gingerbread', 'sage', 'Owns eleven mugs.'),
];
const sections: Section[] = [
  { participant_id: 'noor', section: 'tastes', visibility: 'everyone', visible_from: null, data: { categories: ['books', 'coffee', 'art'], interests: ['bouldering', 'crosswords'], colors: ['forest green', 'rust'], brands: ['Moleskine'] } },
  { participant_id: 'noor', section: 'wishes', visibility: 'santa', visible_from: null, data: { items: [{ title: 'The Hobbit, illustrated edition', link: 'https://example.com', note: 'Hardcover if you can find it' }, { title: 'A nice insulated coffee mug', link: '', note: '' }, { title: 'Something related to Formula 1', link: '', note: 'Surprise me!' }] } },
  { participant_id: 'noor', section: 'limits', visibility: 'santa', visible_from: null, data: { dislikes: ['scented candles', 'nuts (allergy)'], owned: ['a French press'] } },
  { participant_id: 'ada', section: 'tastes', visibility: 'everyone', visible_from: null, data: { categories: ['tech', 'gaming', 'books'], interests: ['synths', 'pixel art'], colors: ['navy'], brands: [] } },
  { participant_id: 'ada', section: 'wishes', visibility: 'santa', visible_from: null, data: { items: [{ title: 'A mechanical keyboard wrist rest', link: '', note: 'Walnut would be lovely' }] } },
  { participant_id: 'ada', section: 'limits', visibility: 'everyone', visible_from: null, data: { dislikes: ['cilantro'], owned: [] } },
];
const base = { description: 'Mulled something, mince pies, and strictly no socks.', theme: 'Handmade or secondhand', host_name: 'Ada', code: 'K7QM-2XPA', event_at: at(12), register_by: at(5), budget_min: 15, budget_max: 30, currency: 'USD' };
export const santaView: View = {
  exchange: { id: 'mock-santa', kind: 'santa', status: 'revealed', name: 'Maple Street Secret Santa', ...base, rules: { max_players: 30 } },
  me: 'ada', is_host: true, people, sections, emails: [{ participant_id: 'noor', email: 'noor@example.com' }],
  assignment: { recipient_id: 'noor', opened_at: null }, cost: { amount: 24, stage: 'bought' },
  desk: { exclusions: [['ada', 'theo']], opened: 2, drawn: 6, spending: { count: 4, avg: 22.5, low: 16, high: 34, inside: 3, wrapped: 2 } }, gifts: [], game: null, moves: [],
};
const g = (id: string, wrap: number, hint: string, holder: string | null, steals: number, d: [string, string, CategoryIcon, number, 'funny' | 'practical' | 'desirable'] | null, mine = false): View['gifts'][0] =>
  ({ id, wrap, hint, holder_id: holder, steals, opened: !!holder, mine, detail: d && { name: d[0], description: d[1], category: d[2], value: d[3], vibe: d[4], image: null, brought_by: 'wes' } });
export const elephantView: View = {
  ...santaView,
  exchange: { ...santaView.exchange, id: 'mock-elephant', kind: 'elephant', status: 'playing', name: 'Office Trunk Show', theme: '', rules: { max_players: 12, max_steals: 2, freeze: true, steal_backs: false, final_turn: true, wrapped: true, host_assist: true } },
  assignment: null, cost: null,
  gifts: [
    g('g1', 0, 'It hums if you shake it', 'noor', 2, ['Gaming headset', 'Wireless, RGB you can turn off', 'gaming', 28, 'desirable']),
    g('g2', 1, 'Not a sweater', null, 0, null), g('g3', 2, '', 'theo', 1, ['Illustrated bird atlas', 'Big enough to be furniture', 'books', 24, 'desirable']),
    g('g4', 3, 'Fragile, like my ego', null, 0, ['A ceramic goose', 'Stares.', 'home', 18, 'funny'], true), g('g5', 5, 'Best before 2031', null, 0, null),
    g('g6', 6, '', 'mina', 0, ['Banana slicer', 'It slices bananas', 'home', 15, 'funny']),
  ],
  game: { version: 4, order: ['noor', 'theo', 'mina', 'ada', 'wes', 'jonah'], turn: 3, active_id: 'ada', phase: 'turns', hot: [] },
  moves: [
    { id: 1, turn: 0, kind: 'open', actor_id: 'noor', gift_id: 'g3', from_id: null, by_host: false, at: at(0) },
    { id: 2, turn: 1, kind: 'steal', actor_id: 'theo', gift_id: 'g3', from_id: 'noor', by_host: false, at: at(0) },
    { id: 3, turn: 1, kind: 'open', actor_id: 'noor', gift_id: 'g1', from_id: null, by_host: false, at: at(0) },
    { id: 4, turn: 2, kind: 'open', actor_id: 'mina', gift_id: 'g6', from_id: null, by_host: false, at: at(0) },
  ],
};
const summaries: Summary[] = [santaView, elephantView].map((v) => ({ id: v.exchange.id, kind: v.exchange.kind, name: v.exchange.name, status: v.exchange.status, event_at: v.exchange.event_at, is_host: true, people: 6 }));
const nope = async () => {};
export const mock: Api = {
  mode: 'practice', mine: async () => summaries, view: async (id) => (id === 'mock-elephant' ? elephantView : santaView), watch: () => () => {},
  create: async () => 'mock-santa', edit: nope,
  lookup: async () => ({ ...santaView.exchange, people: 6, max_players: 30, already_in: false, closed: false }),
  join: async () => 'mock-santa', saveProfile: nope, saveSection: nope, leave: nope, setExclusion: nope, newCode: async () => 'K7QM-2XPA', destroy: nope, draw: nope, reveal: nope,
  openPresent: nope, saveCost: nope, saveGift: nope, startGame: nope, move: nope, resetGame: nope, returnKey: async () => 'key', redeemKey: async () => 'mock-santa',
};
