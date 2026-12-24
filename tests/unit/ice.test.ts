import { describe, expect, it } from 'vitest';
import { growSpikes, reach } from '../../src/pixel/ice';
import { villageLayout, villageSurface } from '../../src/pixel/scenes/village';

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

describe('where ice lands', () => {
  it.each([[180, 370], [300, 238], [400, 230], [180, 125], [640, 225]])('has a roof, a stall and snow at %i by %i', (w, h) => {
    const { ground, post, trade } = villageLayout(w, h), { top, give } = villageSurface(w, h);
    expect(top).toHaveLength(w);
    expect(top[Math.min(w - 1, Math.max(0, post.x + 37))]).toBe(ground - 62);
    expect(top[Math.min(w - 1, trade.x + 42)]).toBe(ground - 58);
    expect(top.some((y, x) => y === ground && give[x] > 1)).toBe(true);
    top.forEach((y, x) => { expect(Number.isFinite(y)).toBe(true); expect(y + give[x]).toBeLessThan(h); });
  });
});
