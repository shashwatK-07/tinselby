import { useSyncExternalStore } from 'react';

/** Small device-only preferences: snow, music and sound effects. */
type Prefs = { snow: boolean; music: boolean; sound: boolean; v: 3 };
const KEY = 'tinselby.prefs';
const listeners = new Set<() => void>();

function load(): Prefs {
  const fresh: Prefs = { snow: true, music: true, sound: true, v: 3 };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    // Sound effects used to start off, and iPhones stayed silent whatever you chose. Start everyone with both on, once.
    if (saved.v !== 3) { delete saved.sound; delete saved.music; }
    return { ...fresh, ...saved, v: 3 };
  } catch { return fresh; }
}
let prefs = load();

export const getPrefs = () => prefs;
export function setPrefs(next: Partial<Prefs>) {
  prefs = { ...prefs, ...next };
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* private browsing */ }
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const usePrefs = () => useSyncExternalStore(subscribe, getPrefs);

const query = window.matchMedia('(prefers-reduced-motion: reduce)');
const onMotion = (l: () => void) => { query.addEventListener('change', l); return () => query.removeEventListener('change', l); };
export const useStill = () => useSyncExternalStore(onMotion, () => query.matches);
export function useMotionPrefs() {
  return { still: useStill(), snow: usePrefs().snow };
}
