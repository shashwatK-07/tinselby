import { getPrefs } from './prefs';

/** Tiny square-wave blips, and ice. */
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

function sounding(play: (ac: AudioContext) => void) {
  // Before the first tap browsers hold sounds back, then let them all out at once. Skip them instead.
  if (!getPrefs().sound || navigator.userActivation?.hasBeenActive === false) return;
  try { ac ??= new AudioContext(); void ac.resume(); play(ac); } catch { /* no audio device */ }
}

export function sfx(name: keyof typeof TUNES) {
  sounding((ac) => {
    for (const [f, at, len] of TUNES[name] as Note[]) {
      const o = ac.createOscillator(), g = ac.createGain(), t0 = ac.currentTime + at;
      o.type = 'square'; o.frequency.value = f;
      g.gain.setValueAtTime(0.035, t0); g.gain.exponentialRampToValueAtTime(0.0008, t0 + len);
      o.connect(g).connect(ac.destination); o.start(t0); o.stop(t0 + len + 0.02);
    }
  });
}

const any = (a: number, b: number) => a + Math.random() * (b - a);
let hiss: AudioBuffer | undefined;

/** Ice breaking: a crunch of short noise grains, then glassy pings scattering away. Bigger ice sounds lower. */
export function shatter(size: number) {
  sounding((ac) => {
    const now = ac.currentTime, deep = Math.min(1, size / 14);
    if (!hiss) { hiss = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    for (let i = 0; i < 9; i++) {
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = now + (i ? any(0.005, 0.15) : 0), len = i ? any(0.012, 0.04) : 0.07;
      s.buffer = hiss; f.type = 'bandpass'; f.frequency.value = any(2200, 6500) * (1.25 - deep * 0.5); f.Q.value = 1.1;
      g.gain.setValueAtTime(i ? any(0.05, 0.13) : 0.2, t); g.gain.exponentialRampToValueAtTime(0.0005, t + len);
      s.connect(f).connect(g).connect(ac.destination); s.start(t, any(0, 0.4)); s.stop(t + len);
    }
    for (let i = 0; i < 8 + Math.round(deep * 7); i++) {
      const o = ac.createOscillator(), g = ac.createGain(), t = now + 0.02 + Math.random() ** 1.6 * 0.6, len = any(0.09, 0.32);
      o.frequency.value = any(2600, 7200) * (1.15 - deep * 0.3);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(any(0.008, 0.028) * (1 - (t - now) * 0.9), t + 0.002); g.gain.exponentialRampToValueAtTime(0.0002, t + len);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
    }
  });
}

export function drip() {
  sounding((ac) => {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime, f = any(900, 1500);
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.9, t + 0.05);
    g.gain.setValueAtTime(0.018, t); g.gain.exponentialRampToValueAtTime(0.0004, t + 0.08);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.09);
  });
}
