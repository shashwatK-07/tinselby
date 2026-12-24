/**
 * The town's music, as plain notes. Two kinds take turns: wandering pieces made
 * up fresh each time, and slow settings of carols old enough to belong to everyone.
 */
export type Voice = 'piano' | 'bell' | 'pad';
export type Note = { at: number; midi: number; len: number; vel: number; voice: Voice };
export type Piece = { name: string; notes: Note[]; length: number };
type Chord = keyof typeof CHORDS;

// Bass first, then an open voicing that leaves the tune room to breathe.
const CHORDS = {
  C: [36, 55, 60, 64], Cmaj7: [36, 55, 59, 64], G: [43, 55, 59, 62], F: [41, 53, 57, 60], Fmaj7: [41, 57, 60, 64],
  Am: [45, 57, 60, 64], Am7: [45, 55, 60, 64], Dm: [38, 53, 57, 62], Dm7: [38, 53, 57, 60], Em7: [40, 55, 59, 62],
};
const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pitch = (n: string) => 12 * (Number(n[1]) + 1) + STEPS[n[0]];

/** `tune` is "note:beats" words; `chords` has one entry per bar, or "X/Y" for half a bar each. */
export type Carol = { name: string; beats: number; pickup: number; bpm: number; tune: string; chords: string };
export const CAROLS: Carol[] = [
  { name: 'Silent Night', beats: 3, pickup: 0, bpm: 66,
    tune: 'G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3 E5:3 C5:1 G4:1 E4:1 G4:1.5 F4:.5 D4:1 C4:6',
    chords: 'C C C C G G C C F F C C F F C C G G C C C G C C' },
  { name: 'The First Noel', beats: 3, pickup: 1, bpm: 70,
    tune: 'E4:.5 D4:.5 C4:1.5 D4:.5 E4:.5 F4:.5 G4:2 A4:.5 B4:.5 C5:1 B4:1 A4:1 G4:2 A4:.5 B4:.5 C5:1 B4:1 A4:1 G4:1 A4:1 B4:1 C5:1 G4:1 F4:1 E4:2 E4:.5 D4:.5 C4:1.5 D4:.5 E4:.5 F4:.5 G4:2 C5:.5 B4:.5 A4:2 A4:1 G4:3 C5:1 B4:1 A4:1 G4:1 A4:1 B4:1 C5:1 G4:1 F4:1 E4:3',
    chords: 'C Em7 F C F G C C C Em7 F C Am G C C' },
  { name: 'In the Bleak Midwinter', beats: 4, pickup: 0, bpm: 60,
    tune: 'E4:1.5 F4:.5 G4:1 E4:1 D4:2 C4:2 D4:1.5 E4:.5 D4:1 A3:1 D4:4 E4:1.5 F4:.5 G4:1 E4:1 D4:2 C4:2 D4:1 E4:1 D4:1.5 C4:.5 C4:4 F4:1.5 E4:.5 F4:1 G4:1 A4:1 A4:1 E4:2 G4:1 E4:1 D4:1 C4:1 B3:4 E4:1.5 F4:.5 G4:1 E4:1 D4:2 C4:2 D4:1 E4:1 D4:1.5 C4:.5 C4:4',
    chords: 'C G/Am Dm G C G/Am G C F F/Am C G C G/Am G C' },
];

type Dice = () => number;
const between = (r: Dice, a: number, b: number) => a + r() * (b - a);
const pick = <T,>(r: Dice, xs: readonly T[]) => xs[Math.floor(r() * xs.length)];

function accompany(notes: Note[], chord: Chord, at: number, bar: number, r: Dice) {
  const [bass, ...upper] = CHORDS[chord];
  notes.push({ at, midi: bass, len: bar * 1.1, vel: 0.42, voice: 'piano' });
  upper.forEach((midi, i) => {
    notes.push({ at, midi, len: bar, vel: 0.2, voice: 'pad' });
    notes.push({ at: at + (bar * (i + 1)) / 4 + between(r, 0, 0.03), midi, len: bar * 0.7, vel: between(r, 0.15, 0.22), voice: 'piano' });
  });
}

function finish(name: string, notes: Note[], r: Dice): Piece {
  const shift = pick(r, [-5, -3, -2, 0]);
  const moved = notes.map((n) => ({ ...n, midi: n.midi + shift })).sort((a, b) => a.at - b.at);
  return { name, notes: moved, length: Math.max(...moved.map((n) => n.at + n.len)) };
}

export function carol(c: Carol, r: Dice = Math.random): Piece {
  const beat = 60 / c.bpm, bar = c.beats * beat, notes: Note[] = [];
  // Two quiet bars first, so the tune arrives instead of starting.
  const start = 2 * bar;
  accompany(notes, 'C', 0, bar, r); accompany(notes, 'Fmaj7', bar, bar, r);
  let t = start - c.pickup * beat;
  for (const word of c.tune.split(' ')) {
    const [n, b] = word.split(':'), len = Number(b) * beat;
    notes.push({ at: t + between(r, 0, 0.025), midi: pitch(n) + 12, len: len * 1.3, vel: between(r, 0.5, 0.6), voice: 'piano' });
    if (Number(b) >= 3) notes.push({ at: t + beat, midi: pitch(n) + 24, len: 1.5, vel: 0.13, voice: 'bell' });
    t += len;
  }
  c.chords.split(' ').forEach((entry, i) => {
    const halves = entry.split('/') as Chord[];
    halves.forEach((h, j) => accompany(notes, h, start + i * bar + (j * bar) / halves.length, bar / halves.length, r));
  });
  return finish(c.name, notes, r);
}

const WANDERS: Chord[][] = [
  ['Cmaj7', 'Am7', 'Fmaj7', 'G'], ['Fmaj7', 'Cmaj7', 'Dm7', 'Am7'], ['Am7', 'Fmaj7', 'Cmaj7', 'Em7'], ['Fmaj7', 'Em7', 'Dm7', 'Cmaj7'],
];
const PENTATONIC = [67, 69, 72, 74, 76, 79, 81, 84];

/** A few notes, a pause, a few more. Phrases come back so it feels like a tune, not chance. */
export function wander(r: Dice = Math.random): Piece {
  const bar = between(r, 4.2, 5.2), beat = bar / 4, notes: Note[] = [], [a, b] = [pick(r, WANDERS), pick(r, WANDERS)];
  const phrase = () => {
    let i = Math.floor(between(r, 2, 6));
    return pick(r, [[0, 1.5, 2], [0.5, 1, 2.5], [0, 1, 1.5, 3], [1, 2]]).map((at) => {
      i = Math.max(0, Math.min(PENTATONIC.length - 1, i + pick(r, [-2, -1, -1, 1, 1, 2])));
      return { at, midi: PENTATONIC[i] };
    });
  };
  const [p, q] = [phrase(), phrase()];
  [a, a, b, a].flat().forEach((chord, n) => {
    const at = n * bar;
    accompany(notes, chord, at, bar, r);
    if (n < 2 || n % 4 === 3) { if (r() < 0.4) notes.push({ at: at + 2 * beat, midi: pick(r, PENTATONIC) + 12, len: 2, vel: 0.12, voice: 'bell' }); return; }
    for (const s of n % 4 === 2 ? phrase() : n % 2 ? q : p) notes.push({ at: at + s.at * beat + between(r, 0, 0.04), midi: s.midi, len: beat * 2.4, vel: between(r, 0.4, 0.55), voice: 'piano' });
  });
  accompany(notes, 'Cmaj7', 16 * bar, bar * 1.3, r);
  return finish('Snow on the roofs', notes, r);
}
