import { describe, expect, it } from 'vitest';
import { steadyStorage, wasUnsigned } from '../../src/data/session';

const disk = () => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as unknown as Storage & { m: Map<string, string> }; };

describe('staying signed in', () => {
  it('survives the browser clearing its storage, and puts the sign-in back', () => {
    const d = disk(), s = steadyStorage(() => d);
    s.setItem('k', 'me'); d.m.clear();
    expect(s.getItem('k')).toBe('me');
    expect(d.m.get('k')).toBe('me');
  });
  it('works when storage is blocked or full', () => {
    const blocked = steadyStorage(() => { throw new Error('denied'); });
    blocked.setItem('k', 'me'); expect(blocked.getItem('k')).toBe('me');
    const d = disk(); d.m.set('k', 'old'); d.setItem = () => { throw new Error('full'); };
    const full = steadyStorage(() => d);
    full.setItem('k', 'new'); expect(full.getItem('k')).toBe('new');
  });
  it('follows another tab, and really forgets on sign-out', () => {
    const d = disk(), s = steadyStorage(() => d);
    s.setItem('k', 'one'); d.m.set('k', 'two');
    expect(s.getItem('k')).toBe('two');
    s.removeItem('k'); expect(s.getItem('k')).toBeNull();
  });
  it('only retries when nobody was signed in, never on a real refusal', () => {
    expect(wasUnsigned({ code: '42501', message: 'permission denied for function join_exchange' }, 401)).toBe(true);
    expect(wasUnsigned({ code: 'PGRST303', message: 'JWT expired' }, 401)).toBe(true);
    expect(wasUnsigned({ code: 'P0001', message: 'Only the host can do that.' }, 400)).toBe(false);
  });
});
