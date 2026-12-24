import { describe, expect, it } from 'vitest';
import { INK } from '../../src/pixel/palette';
import { GLYPHS, RAW, breath, grid, type SpriteName } from '../../src/pixel/sprites';

const legal = new Set([...Object.keys(INK), '.', '1', '2']);

describe('sprites', () => {
  for (const name of Object.keys(RAW) as SpriteName[]) {
    it(`${name} is a clean rectangle in the shared palette`, () => {
      const rows = grid(name);
      const bad = rows.map((r, i) => [i, r.length, r] as const).filter(([, n]) => n !== rows[0].length);
      expect(bad).toEqual([]);
      expect([...new Set(rows.join(''))].filter((c) => !legal.has(c))).toEqual([]);
      expect(breath(name).length).toBe(rows.length);
    });
  }
  it('glyphs are 10x10', () => {
    for (const [name, g] of Object.entries(GLYPHS)) {
      const rows = g.split('|');
      expect([name, rows.length, ...new Set(rows.map((r) => r.length))]).toEqual([name, 10, 10]);
    }
  });
});
