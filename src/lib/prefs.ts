import { useSyncExternalStore } from 'react';

/** Small device-only preferences: snow, music and sound effects. */
type Prefs = { snow: boolean; music: boolean; sound: boolean };
const KEY = 'tinselby.prefs';
const listeners = new Set<() => void>();

function load(): Prefs {
  try { return { snow: true, music: true, sound: false, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; }
  catch { return { snow: true, music: true, sound: false }; }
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
