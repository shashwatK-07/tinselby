import { budget, money } from '../lib/format';
import type { Exchange } from '../lib/types';
import { Sprite } from './kit';

type Money = Pick<Exchange, 'budget_min' | 'budget_max' | 'currency'>;
export function budgetVerdict(amount: number, x: Money): { word: string; ok: boolean } {
  if (x.budget_max !== null && amount > x.budget_max) return { word: `${money(amount - x.budget_max, x.currency)} over the top`, ok: false };
  if (x.budget_min !== null && amount < x.budget_min) return { word: `${money(x.budget_min - amount, x.currency)} under the minimum`, ok: false };
  return { word: x.budget_min === null && x.budget_max === null ? 'No limits here' : 'Right in the budget', ok: true };
}

/** A coin rolling along a ruler. The green stretch is the host's range. */
export function BudgetTrack({ amount, x }: { amount: number | null; x: Money }) {
  const lo = x.budget_min ?? 0, hi = x.budget_max ?? Math.max(lo * 2, (amount ?? 0) * 1.3, 20);
  const pad = Math.max((hi - lo) * 0.5, hi * 0.2, 1), from = Math.max(0, lo - pad), to = hi + pad;
  const pos = (n: number) => Math.max(0, Math.min(100, ((n - from) / (to - from)) * 100));
  const v = amount === null ? null : budgetVerdict(amount, x);
  return (
    <div>
      <div className="relative h-14" role="img" aria-label={`${budget(x.budget_min, x.budget_max, x.currency)}. ${v ? `${money(amount, x.currency)}: ${v.word}` : 'No cost noted yet'}`}>
        <div className="absolute inset-x-0 top-8 h-3 bg-paper-400 shadow-[0_0_0_3px_var(--color-line)]"><div className="absolute inset-y-0 bg-pine-300" style={{ left: `${pos(lo)}%`, right: `${100 - pos(hi)}%` }} /></div>
        {x.budget_min !== null && <span className="absolute top-0 -translate-x-1/2 text-sm" style={{ left: `${pos(lo)}%` }}>{money(lo, x.currency)}</span>}
        {x.budget_max !== null && <span className="absolute top-0 -translate-x-1/2 text-sm" style={{ left: `${pos(hi)}%` }}>{money(hi, x.currency)}</span>}
        {amount !== null && <span className="absolute top-[20px] transition-[left] duration-300 ease-settle" style={{ left: `calc(${pos(amount)}% - 18px)` }}><Sprite name="coin" scale={3} /></span>}
      </div>
      {v && <p className={`mt-1 font-pixel text-[21px] leading-tight ${v.ok ? 'text-pine-500' : 'text-berry-700'}`}>{v.word}</p>}
    </div>
  );
}
