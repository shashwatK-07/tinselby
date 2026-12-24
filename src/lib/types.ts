import type { Scarf } from '../pixel/palette';
import type { CategoryIcon, VillagerName } from '../pixel/sprites';

export type Kind = 'santa' | 'elephant';
export type Status = 'open' | 'drawn' | 'revealed' | 'playing' | 'finished';

export type ElephantRules = {
  max_steals: number;      // steals a gift can take before it freezes
  freeze: boolean;         // false: no limit
  steal_backs: boolean;    // may a gift be stolen again in the same turn?
  final_turn: boolean;     // first player may swap at the end
  wrapped: boolean;        // gifts stay secret until opened
  host_assist: boolean;    // host may move for the player whose turn it is
};
export type Rules = Partial<ElephantRules> & { max_players: number };

export type Exchange = {
  id: string; kind: Kind; status: Status; name: string; description: string; theme: string; host_name: string;
  code: string; event_at: string; register_by: string; budget_min: number | null; budget_max: number | null; currency: string;
  rules: Rules;
};

export type Villager = {
  id: string; name: string; blurb: string; villager: VillagerName; scarf: Scarf;
  is_host: boolean; playing: boolean; has_list: boolean; has_gift: boolean;
};

export type Visibility = 'everyone' | 'santa' | 'host' | 'date' | 'me';
export type Wish = { title: string; link: string; note: string };
export type Tastes = { categories: CategoryIcon[]; interests: string[]; colors: string[]; brands: string[] };
export type Limits = { dislikes: string[]; owned: string[] };
export type Wishes = { items: Wish[] };
export type SectionData = { tastes: Tastes; limits: Limits; wishes: Wishes };
export type SectionName = keyof SectionData;
export type Section<K extends SectionName = SectionName> = {
  [S in SectionName]: { participant_id: string; section: S; visibility: Visibility; visible_from: string | null; data: SectionData[S] };
}[K];

export type Stage = 'looking' | 'bought' | 'wrapped';

export type Vibe = 'funny' | 'practical' | 'desirable';
export type Gift = {
  id: string; wrap: number; hint: string; holder_id: string | null; steals: number; opened: boolean; mine: boolean;
  /** null while the gift is still a secret to you */
  detail: { name: string; description: string; category: CategoryIcon; value: number | null; vibe: Vibe | null; image: string | null; brought_by: string } | null;
};
export type Game = {
  version: number; order: string[]; turn: number; active_id: string | null; phase: 'turns' | 'final' | 'done';
  /** gifts already stolen during this turn, which cannot be stolen again until the next one */
  hot: string[];
};
export type MoveKind = 'open' | 'steal' | 'keep' | 'swap' | 'skip';
export type Move = { id: number; turn: number; kind: MoveKind; actor_id: string; gift_id: string | null; from_id: string | null; by_host: boolean; at: string };

/** Everything the signed-in person is allowed to see about one exchange. */
export type View = {
  exchange: Exchange;
  me: string;
  is_host: boolean;
  people: Villager[];
  sections: Section[];
  emails: { participant_id: string; email: string }[];
  assignment: { recipient_id: string; opened_at: string | null } | null;
  cost: { amount: number | null; stage: Stage } | null;
  desk: { exclusions: [string, string][]; opened: number; drawn: number; spending: { count: number; avg: number | null; low: number | null; high: number | null; inside: number; wrapped: number } } | null;
  gifts: Gift[];
  game: Game | null;
  moves: Move[];
};

export type Invitation = Pick<Exchange, 'id' | 'kind' | 'name' | 'description' | 'theme' | 'host_name' | 'event_at' | 'register_by' | 'budget_min' | 'budget_max' | 'currency' | 'status'> & { people: number; max_players: number; already_in: boolean; closed: boolean };
export type Summary = Pick<Exchange, 'id' | 'kind' | 'name' | 'status' | 'event_at'> & { is_host: boolean; people: number };

export type NewExchange = Omit<Exchange, 'id' | 'code' | 'status'> & { host: Profile; host_plays: boolean };
export type Profile = { name: string; blurb: string; email: string; villager: VillagerName; scarf: Scarf };
export type GiftDraft = { name: string; description: string; hint: string; category: CategoryIcon; value: number | null; vibe: Vibe | null; image: string | null; wrap: number };

/** The only door to the data. Live mode talks to Supabase; practice mode to an in-browser Postgres running the same SQL. */
export interface Api {
  mode: 'live' | 'practice';
  mine(): Promise<Summary[]>;
  view(exchange: string): Promise<View>;
  watch(exchange: string, onChange: () => void): () => void;
  create(x: NewExchange): Promise<string>;
  edit(exchange: string, x: Partial<Omit<Exchange, 'id' | 'code' | 'kind' | 'status' | 'host_name'>>): Promise<void>;
  lookup(code: string): Promise<Invitation>;
  join(code: string, p: Profile): Promise<string>;
  saveProfile(exchange: string, p: Profile): Promise<void>;
  saveSection<K extends SectionName>(exchange: string, section: K, data: SectionData[K], visibility: Visibility, from: string | null): Promise<void>;
  leave(exchange: string, participant: string): Promise<void>;
  setExclusion(exchange: string, a: string, b: string, on: boolean): Promise<void>;
  newCode(exchange: string): Promise<string>;
  destroy(exchange: string): Promise<void>;
  draw(exchange: string, confirm?: string): Promise<void>;
  reveal(exchange: string): Promise<void>;
  openPresent(exchange: string): Promise<void>;
  saveCost(exchange: string, amount: number | null, stage: Stage): Promise<void>;
  saveGift(exchange: string, g: GiftDraft): Promise<void>;
  startGame(exchange: string): Promise<void>;
  move(exchange: string, kind: MoveKind, gift: string | null, version: number): Promise<void>;
  resetGame(exchange: string): Promise<void>;
  returnKey(exchange: string): Promise<string>;
  redeemKey(key: string): Promise<string>;
}
