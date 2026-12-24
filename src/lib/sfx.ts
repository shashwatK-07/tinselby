import { getPrefs } from './prefs';

/** Tiny square-wave blips. Off until someone turns sound on. */
let ac: AudioContext | undefined;
type Note = [freq: number, at: number, len: number];
const TUNES = {
  tick: [[660, 0, 0.04]],
  page: [[440, 0, 0.05], [587, 0.05, 0.06]],
  oops: [[220, 0, 0.09], [175, 0.09, 0.14]],
  steal: [[392, 0, 0.06], [330, 0.06, 0.06], [523, 0.13, 0.1]],
  open: [[523, 0, 0.07], [659, 0.07, 0.07], [784, 0.14, 0.07], [1047, 0.21, 0.18]],
  reveal: [[392, 0, 0.1], [523, 0.1, 0.1], [659, 0.2, 0.1], [784, 0.3, 0.1], [659, 0.4, 0.1], [784, 0.5, 0.12], [1047, 0.62, 0.35]],
} satisfies Record<string, Note[]>;

export function sfx(name: keyof typeof TUNES) {
  if (!getPrefs().sound) return;
  try {
    ac ??= new AudioContext();
    void ac.resume();
    for (const [f, at, len] of TUNES[name] as Note[]) {
      const o = ac.createOscillator(), g = ac.createGain(), t0 = ac.currentTime + at;
      o.type = 'square'; o.frequency.value = f;
      g.gain.setValueAtTime(0.035, t0); g.gain.exponentialRampToValueAtTime(0.0008, t0 + len);
      o.connect(g).connect(ac.destination); o.start(t0); o.stop(t0 + len + 0.02);
    }
  } catch { /* no audio device */ }
}
