import { describe, expect, it } from 'vitest';
import { CAROLS, carol, wander } from '../../src/lib/tunes';

describe('town music', () => {
  it.each(CAROLS)('$name: the tune and chords are the same length', (c) => {
    const beats = c.tune.split(' ').reduce((n, w) => n + Number(w.split(':')[1]), 0);
    expect(beats - c.pickup).toBe(c.chords.split(' ').length * c.beats);
  });
  it('every piece is in order, playable and in a gentle range', () => {
    for (const p of [...CAROLS.map((c) => carol(c)), ...Array.from({ length: 200 }, () => wander())]) {
      expect(p.length).toBeGreaterThan(40); expect(p.length).toBeLessThan(150);
      p.notes.forEach((n, i) => {
        expect(n.at).toBeGreaterThanOrEqual(p.notes[i - 1]?.at ?? 0);
        expect(Number.isInteger(n.midi) && n.midi >= 30 && n.midi <= 103).toBe(true);
        expect(n.len).toBeGreaterThan(0);
      });
    }
  });
});
