import { describe, expect, it } from 'vitest';
import { match, words } from '../../src/lib/match';
import { countdownLine, normaliseCode, timeLeft } from '../../src/lib/format';

const tastes = { categories: ['tech', 'gaming', 'books'] as never[], interests: ['bouldering'], colors: ['navy'], brands: ['Moleskine'] };
const gift = (name: string, category: string, description = '') => ({ name, description, category: category as never });

describe('gift matching', () => {
  it('ranks the brief’s example the way a friend would', () => {
    const score = (n: string, c: string) => match(gift(n, c), { tastes })!.score;
    const [headset, kitchen, book] = [score('Gaming headset', 'gaming'), score('Kitchen appliance', 'home'), score('Illustrated book', 'books')];
    expect(headset).toBeGreaterThan(book);
    expect(book).toBeGreaterThan(kitchen);
    expect(kitchen).toBe(0);
  });
  it('spots a specific wish', () => {
    const m = match(gift('The Hobbit (illustrated)', 'books'), { tastes, wishes: { items: [{ title: 'The Hobbit illustrated edition', link: '', note: '' }] } })!;
    expect(m.label).toBe('Excellent match!');
    expect(m.reasons.join()).toContain('The Hobbit');
  });
  it('dislikes and things already owned beat everything else', () => {
    expect(match(gift('Scented candle', 'home'), { tastes: { ...tastes, categories: ['home'] as never[] }, limits: { dislikes: ['scented candles'], owned: [] } })!.tone).toBe('no');
    expect(match(gift('French press', 'coffee'), { limits: { dislikes: ['x'], owned: ['a French press'] } })!.tone).toBe('no');
  });
  it('stays quiet about wrapped gifts and empty lists', () => {
    expect(match(null, { tastes })).toBeNull();
    expect(match(gift('Socks', 'clothing'), {})).toBeNull();
  });
  it('folds plurals, accents and filler', () => expect(words('Some candles for the Café, berries')).toEqual(['candle', 'cafe', 'berry']));
});

describe('codes and clocks', () => {
  it('tidies typed codes', () => {
    expect(normaliseCode('k7qm 2xpa')).toBe('K7QM-2XPA');
    expect(normaliseCode('k7q')).toBe('K7Q');
  });
  it('counts down to the configured date', () => {
    const now = Date.UTC(2030, 5, 1);
    expect(timeLeft(new Date(now + 12 * 864e5 + 3 * 36e5 + 9 * 6e4).toISOString(), now)).toMatchObject({ days: 12, hours: 3, minutes: 9, past: false });
    expect(timeLeft(new Date(now - 1).toISOString(), now).past).toBe(true);
    expect(countdownLine(new Date(now + 2 * 864e5 + 5).toISOString(), now)).toContain('Only 2 days');
  });
});
