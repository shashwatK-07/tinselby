import { getPrefs } from './prefs';

/** Tiny square-wave blips, and ice. */
let ac: AudioContext | undefined;

export function openAudio() {
  // Without this an iPhone treats us like a ringtone, and its silent switch mutes everything.
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (session) try { session.type = 'playback'; } catch { /* not allowed here */ }
  return new AudioContext();
}

/** Called from taps and key presses. Icicles break between taps, when an iPhone won't let sound start. */
export function wakeSfx() {
  if (!getPrefs().sound || navigator.userActivation?.isActive === false) return;
  try { ac ??= openAudio(); if (ac.state !== 'running') void ac.resume().catch(() => {}); } catch { /* no audio device */ }
}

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
  try {
    ac ??= openAudio();
    if (ac.state !== 'running') {
      void ac.resume().catch(() => {});
      // Still held back, so this would only pile up and burst out later.
      if (!navigator.userActivation?.isActive) return;
    }
    play(ac);
  } catch { /* no audio device */ }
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
const grit = new WeakMap<BaseAudioContext, AudioBuffer>();

/** Ice breaking: a sharp crack, a dense gravelly crunch, and a little glass scattering after. Bigger ice is deeper and longer. */
export function shatterInto(ac: BaseAudioContext, size: number) {
  const now = ac.currentTime, deep = Math.min(1, size / 22);
  let noise = grit.get(ac);
  if (!noise) {
    grit.set(ac, (noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)));
    // Mostly silence with sudden spikes, which is what makes a crunch crunchy rather than hissy.
    const d = noise.getChannelData(0); let e = 0;
    for (let i = 0; i < d.length; i++) { if (Math.random() < 0.012) e = Math.random() ** 0.5; d[i] = (Math.random() * 2 - 1) * (0.1 + e); e *= 0.965; }
  }
  const drive = ac.createWaveShaper(), out = ac.createGain();
  drive.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh(((i - 128) / 128) * 3.2));
  out.gain.value = 0.26; drive.connect(out).connect(ac.destination);
  const grain = (t: number, len: number, hz: number, q: number, loud: number) => {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise!; f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = q;
    g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(f).connect(g).connect(drive); s.start(t, any(0, 0.7)); s.stop(t + len);
  };
  grain(now, 0.05, 3200, 0.5, 1.6);
  grain(now, 0.13 + deep * 0.08, 560 - deep * 220, 0.6, 2.6);
  // Bites come thick at first and thin out, like a boot through crusted snow.
  const bites = 20 + Math.round(deep * 16), span = 0.26 + deep * 0.2;
  for (let i = 0; i < bites; i++) { const k = Math.random() ** 1.5; grain(now + 0.012 + k * span, any(0.014, 0.05), any(420, 2900) * (1.2 - deep * 0.4), any(0.8, 2.2), any(0.6, 1.5) * (1 - k * 0.6)); }
  for (let i = 0; i < 6 + Math.round(deep * 5); i++) {
    const o = ac.createOscillator(), g = ac.createGain(), t = now + 0.06 + Math.random() ** 1.4 * 0.6, len = any(0.07, 0.24);
    o.frequency.value = any(2600, 6400) * (1.15 - deep * 0.3);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(any(0.006, 0.018), t + 0.002); g.gain.exponentialRampToValueAtTime(0.0002, t + len);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
  }
}
export function shatter(size: number) { sounding((ac) => shatterInto(ac, size)); }

export function drip() {
  sounding((ac) => {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime, f = any(900, 1500);
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.9, t + 0.05);
    g.gain.setValueAtTime(0.018, t); g.gain.exponentialRampToValueAtTime(0.0004, t + 0.08);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.09);
  });
}
