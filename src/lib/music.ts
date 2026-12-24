import { useSyncExternalStore } from 'react';
import { getPrefs, setPrefs } from './prefs';
import { openAudio, wakeSfx } from './sfx';
import { CAROLS, carol, wander, type Note, type Piece } from './tunes';

/** Everything is synthesised here: a felt piano, a small bell and a warm hum in a big snowy room. */
export function room(ac: BaseAudioContext) {
  const master = ac.createGain(), dry = ac.createGain(), wet = ac.createGain(), hall = ac.createConvolver();
  const size = Math.floor(ac.sampleRate * 3.2), tail = ac.createBuffer(2, size, ac.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = tail.getChannelData(c); let soft = 0;
    for (let i = 0; i < size; i++) { soft += (Math.random() * 2 - 1 - soft) * 0.25; d[i] = soft * (1 - i / size) ** 3; }
  }
  hall.buffer = tail; dry.gain.value = 0.75; wet.gain.value = 0.55;
  dry.connect(master); hall.connect(wet).connect(master); master.connect(ac.destination);
  const waves = {
    piano: ac.createPeriodicWave(new Float32Array(7), new Float32Array([0, 1, 0.35, 0.14, 0.07, 0.03, 0.015])),
    bell: ac.createPeriodicWave(new Float32Array(7), new Float32Array([0, 1, 0, 0.12, 0, 0, 0.05])),
    pad: ac.createPeriodicWave(new Float32Array(4), new Float32Array([0, 1, 0.12, 0.08])),
  };
  const play = (n: Note, t0: number) => {
    const t = t0 + n.at, o = ac.createOscillator(), tone = ac.createBiquadFilter(), g = ac.createGain(), f = 440 * 2 ** ((n.midi - 69) / 12);
    o.setPeriodicWave(waves[n.voice]); o.frequency.value = f; o.detune.value = Math.random() * 8 - 4;
    tone.type = 'lowpass'; tone.Q.value = 0.3;
    const peak = n.vel * (n.voice === 'pad' ? 0.11 : 0.3), ring = n.voice === 'pad' ? n.len + 1.4 : Math.max(1.6, n.len * 1.4);
    g.gain.setValueAtTime(0, t);
    if (n.voice === 'pad') { tone.frequency.value = 700; g.gain.linearRampToValueAtTime(peak, t + n.len * 0.4); g.gain.setValueAtTime(peak, t + n.len * 0.7); g.gain.linearRampToValueAtTime(0, t + ring); }
    else {
      tone.frequency.setValueAtTime(Math.min(5000, f * 6), t); tone.frequency.exponentialRampToValueAtTime(Math.max(300, f * 1.5), t + ring * 0.6);
      g.gain.linearRampToValueAtTime(peak, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + ring);
    }
    o.connect(tone).connect(g); g.connect(dry); g.connect(hall);
    o.onended = () => g.disconnect();
    o.start(t); o.stop(t + ring + 0.05);
  };
  return { master, play };
}

const VOLUME = 0.7, AHEAD = 2.5;
let ac: AudioContext | undefined, desk: ReturnType<typeof room> | undefined;
let piece: Piece | undefined, from = 0, next = 0, turn = 0, playing = false;
let resting: ReturnType<typeof setTimeout> | undefined;
const songs = [...CAROLS].sort(() => Math.random() - 0.5);
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());

function tend() {
  if (!ac || !desk || ac.state !== 'running') return;
  if (!piece || (next >= piece.notes.length && ac.currentTime > from + piece.length)) {
    // Silence between pieces is part of it.
    from = ac.currentTime + (piece ? 7 + Math.random() * 9 : 0.3); next = 0;
    piece = turn % 2 ? carol(songs[Math.floor(turn / 2) % songs.length]) : wander();
    turn++;
  }
  while (next < piece.notes.length && from + piece.notes[next].at < ac.currentTime + AHEAD) desk.play(piece.notes[next++], from);
}

/** Browsers only allow sound after a tap or key press, so this is called from one. */
function refresh() {
  const want = getPrefs().music && !document.hidden && (!!ac || !!navigator.userActivation?.isActive || !('userActivation' in navigator));
  // Phones cut the sound for calls, locking and switching apps, and may only give it back on a tap.
  if (want && playing && ac!.state !== 'running') void ac!.resume().catch(() => {});
  if (want === playing) return;
  try {
    if (want) {
      if (!ac) { ac = openAudio(); desk = room(ac); desk.master.gain.value = 0; setInterval(tend, 400); ac.onstatechange = () => { tend(); tell(); }; }
      clearTimeout(resting); void ac.resume().catch(() => {});
    }
    desk!.master.gain.cancelScheduledValues(ac!.currentTime);
    desk!.master.gain.setTargetAtTime(want ? VOLUME : 0, ac!.currentTime, want ? 0.8 : 0.15);
    if (!want) resting = setTimeout(() => void ac!.suspend(), 700);
    playing = want; tell();
  } catch { /* no audio device */ }
}

export function setMusic(on: boolean) { setPrefs({ music: on }); refresh(); }

export function startMusicOnFirstTouch() {
  for (const type of ['touchend', 'click', 'keydown']) window.addEventListener(type, wakeSfx, true);
  window.addEventListener('click', refresh);
  // A tap or Enter on a button also clicks it; leave that to the click, or the music switch would undo itself.
  // Touches matter on their own because iPhones send no click for a tap on plain scenery.
  const early = (e: Event) => { if (!(e.target as Element).closest?.('button, a, summary')) refresh(); };
  window.addEventListener('keydown', early); window.addEventListener('touchend', early);
  document.addEventListener('visibilitychange', refresh);
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
/** Whether music is really playing, not just wanted. */
export const useMusic = () => useSyncExternalStore(subscribe, () => playing && ac?.state === 'running');
