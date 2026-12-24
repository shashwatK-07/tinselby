import type { SupportedStorage } from '@supabase/supabase-js';

/**
 * Keeps a guest's sign-in even when the browser won't. Private windows, strict
 * privacy settings and in-app browsers can refuse to save things or clear them
 * mid-visit, so this tab always holds its own copy as well.
 */
export function steadyStorage(disk: () => Storage = () => window.localStorage): SupportedStorage {
  const held = new Map<string, string>();
  const read = (key: string) => { try { return disk().getItem(key); } catch { return null; } };
  const write = (key: string, value: string) => { try { disk().setItem(key, value); } catch { /* the tab's copy will do */ } };
  return {
    getItem(key) {
      // What's saved wins, because another tab may have renewed it.
      const saved = read(key);
      if (saved !== null) { held.set(key, saved); return saved; }
      const mine = held.get(key);
      if (mine !== undefined) write(key, mine);
      return mine ?? null;
    },
    setItem(key, value) {
      held.set(key, value);
      write(key, value);
      // A full disk can leave an older sign-in behind. Better none than a stale one.
      if (read(key) !== value) try { disk().removeItem(key); } catch { /* blocked */ }
    },
    removeItem(key) { held.delete(key); try { disk().removeItem(key); } catch { /* blocked */ } },
  };
}

type Failure = { code?: string; message: string };
/** The request arrived without a usable sign-in. Nothing was changed, so it is safe to try again. */
export const wasUnsigned = (e: Failure, status: number) => status === 401 || /^PGRST30[0-3]$/.test(e.code ?? '') || /permission denied for function/.test(e.message);
