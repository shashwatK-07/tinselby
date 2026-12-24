import { useSyncExternalStore } from 'react';

/** Hash routes work on any static host and keep return keys out of server logs. */
const read = () => window.location.hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean).map(decodeURIComponent);
let current = window.location.hash;
let parts = read();
const subscribe = (l: () => void) => { window.addEventListener('hashchange', l); return () => window.removeEventListener('hashchange', l); };
export const useRoute = () => useSyncExternalStore(subscribe, () => {
  if (current !== window.location.hash) { current = window.location.hash; parts = read(); }
  return parts;
});
export const go = (path: string, replace = false) => {
  if (replace) window.location.replace(`#${path}`); else window.location.hash = path;
};
export const absolute = (path: string) => `${window.location.origin}${window.location.pathname}#${path}`;
