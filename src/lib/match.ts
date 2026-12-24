import type { CategoryIcon } from '../pixel/sprites';
import { categoryShort } from '../data/categories';
import type { Gift, Limits, Tastes, Wishes } from './types';

/**
 * How well a gift suits one person, from that person's own list.
 *
 * It runs on their device and only ever reads two things they can already see:
 * their own preferences and gifts that are visible to them. Points:
 *   category   40 for a first choice, falling to 24
 *   wishes     up to 45, by how much of a specific wish the gift covers
 *   hobbies    14 each, up to 28
 *   related    10 for each word that belongs to a loved category, up to 20
 *   brand 10, colour 6
 *   dislikes -70, already owned -45
 */
export type Match = { score: number; label: string; tone: 'great' | 'good' | 'maybe' | 'no'; reasons: string[] } | null;
type Likes = { tastes?: Tastes; wishes?: Wishes; limits?: Limits };

const STOP = new Set('a an and any are at be big by for from good has have i in into is it its just like little me my new nice of on one or please related small some something that the them things this to very want with would you your'.split(' '));

/** Words that point at a category even when the giver filed the gift elsewhere. */
const RELATED: Record<CategoryIcon, string> = {
  tech: 'gadget charger usb cable headphone headset speaker keyboard mouse smart phone laptop tablet camera drone bluetooth led robot',
  books: 'book novel story atlas cookbook comic manga reading bookmark library illustrated poetry fantasy bookshelf',
  clothing: 'scarf hat beanie sock glove mitten sweater jumper shirt hoodie bag tote jewelry earring necklace watch belt wallet',
  food: 'chocolate cookie candy snack biscuit cake jam honey cheese spice sauce popcorn caramel baking sweets',
  coffee: 'coffee tea mug espresso teapot kettle beans brew cocoa cup thermos infuser matcha',
  gaming: 'game gaming controller console headset dice puzzle boardgame nintendo playstation xbox steam minifigure retro arcade card',
  art: 'paint pencil pen sketchbook notebook marker ink craft sticker washi brush canvas journal origami calligraphy stationery',
  home: 'candle blanket pillow lamp vase plant mug frame rug cushion kitchen towel print diffuser planter ornament',
  experiences: 'ticket voucher class workshop museum concert trip pass lesson tour membership dinner show cinema',
  sports: 'hiking camping climbing bouldering running yoga bike cycling ball fitness outdoor tent bottle football tennis ski swim',
  beauty: 'soap lotion skincare perfume balm bath mask cream shampoo makeup nail spa facial moisturizer',
  misc: 'funny gag novelty surprise mystery random weird',
};

const stem = (w: string) => (w.length > 4 && w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
export const words = (s: string) => [...new Set(s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w)).map(stem))];

const overlap = (phrase: string, pool: Set<string>) => {
  const w = words(phrase);
  return w.length ? w.filter((x) => pool.has(x)).length / w.length : 0;
};

export function match(gift: Pick<NonNullable<Gift['detail']>, 'name' | 'description' | 'category'> | null, likes: Likes): Match {
  if (!gift) return null;
  const { tastes, wishes, limits } = likes;
  const anything = tastes && (tastes.categories.length || tastes.interests.length || tastes.brands.length || tastes.colors.length);
  if (!anything && !wishes?.items.length && !limits?.dislikes.length) return null;

  const pool = new Set(words(`${gift.name} ${gift.description}`));
  const reasons: string[] = [];
  let score = 0;

  const no = limits?.dislikes.find((d) => overlap(d, pool) >= 0.5);
  if (no) { score -= 70; reasons.push(`You’d rather avoid: ${no}`); }
  const have = limits?.owned.find((d) => overlap(d, pool) >= 0.6);
  if (have) { score -= 45; reasons.push(`You already have: ${have}`); }

  const best = (wishes?.items ?? []).map((w) => ({ w, o: overlap(w.title, pool) })).sort((a, b) => b.o - a.o)[0];
  if (best && best.o >= 0.34) { score += Math.round(45 * Math.min(1, best.o * 1.25)); reasons.push(`Sounds like your wish: ${best.w.title}`); }

  const rank = tastes?.categories.indexOf(gift.category) ?? -1;
  if (rank >= 0) {
    score += Math.max(24, 40 - rank * 5);
    reasons.push(rank === 0 ? `Your favourite category: ${categoryShort(gift.category)}` : `You like ${categoryShort(gift.category)}`);
  }
  const hobbies = (tastes?.interests ?? []).filter((i) => overlap(i, pool) >= 0.5);
  if (hobbies.length) { score += Math.min(28, hobbies.length * 14); reasons.push(`Goes with ${hobbies.slice(0, 2).join(' and ')}`); }

  const kin = (tastes?.categories ?? []).filter((c) => c !== gift.category && words(RELATED[c]).some((w) => pool.has(w)));
  if (kin.length) { score += Math.min(20, kin.length * 10); reasons.push(`A touch of ${kin.slice(0, 2).map(categoryShort).join(' and ')}`); }
  const brand = tastes?.brands.find((b) => overlap(b, pool) === 1);
  if (brand) { score += 10; reasons.push(`Made by ${brand}`); }
  const color = tastes?.colors.find((c) => overlap(c, pool) === 1);
  if (color) { score += 6; reasons.push(`It’s ${color}`); }

  if (no || have) return { score, label: no ? 'Maybe not for you' : 'You may have one', tone: 'no', reasons };
  if (score >= 60) return { score, label: 'Excellent match!', tone: 'great', reasons };
  if (score >= 38) return { score, label: 'Right up your alley', tone: 'good', reasons };
  if (score >= 14) return { score, label: 'You might love this one', tone: 'maybe', reasons };
  return { score, label: '', tone: 'maybe', reasons };
}

/** How many loved categories a gift touches, for "Matches 2 of your favourites". */
export const touches = (gift: Parameters<typeof match>[0], tastes?: Tastes) =>
  !gift || !tastes ? 0 : tastes.categories.filter((c) => c === gift.category || words(RELATED[c]).some((w) => words(`${gift.name} ${gift.description}`).includes(w))).length;
