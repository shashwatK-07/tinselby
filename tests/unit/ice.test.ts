import { describe, expect, it } from 'vitest';
import { growSpikes, reach } from '../../src/pixel/ice';

describe('icicles', () => {
  it('stay on the ledge, apart from each other, and short above anything readable', () => {
    for (let n = 0; n < 200; n++) {
      const width = 40 + n * 3, clear = [{ from: 10, to: 30, max: 3 }], row = growSpikes(width, 14, clear);
      expect(row.length).toBeGreaterThan(2);
      row.forEach((s, i) => {
        expect(s.x + s.w).toBeLessThanOrEqual(width);
        expect(s.len).toBeLessThanOrEqual(14);
        if (i) expect(s.x).toBeGreaterThan(row[i - 1].x + row[i - 1].w);
        if (s.x + s.w > 10 && s.x < 30) expect(s.len).toBeLessThanOrEqual(3);
      });
    }
  });
  it('wear down as they warm', () => {
    const s = { x: 0, w: 5, len: 14, heat: 0, grown: 1, gone: 0, drip: 0 };
    expect(reach({ ...s, heat: 1 })).toBeLessThan(reach(s));
    expect(reach({ ...s, grown: 0.1 })).toBeLessThan(3);
  });
});
