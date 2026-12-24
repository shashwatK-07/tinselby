import type { ElephantRules } from '../lib/types';
import { Stepper, Toggle } from './kit';

export const DEFAULT_RULES: ElephantRules = { max_steals: 3, freeze: true, steal_backs: false, final_turn: true, wrapped: true, host_assist: true };

export function ElephantRulesEditor({ rules, onChange }: { rules: ElephantRules; onChange: (r: ElephantRules) => void }) {
  const set = (x: Partial<ElephantRules>) => onChange({ ...rules, ...x });
  return (
    <div className="grid gap-5">
      <Toggle on={rules.wrapped} onChange={(wrapped) => set({ wrapped })} label="Keep gifts wrapped" help={rules.wrapped ? 'Nobody sees what a gift is until it’s opened.' : 'Everyone can see the whole table before the game.'} />
      <Toggle on={rules.freeze} onChange={(freeze) => set({ freeze })} label="Freeze popular gifts" help={rules.freeze ? 'After enough steals, a gift stays with whoever has it.' : 'Gifts can be stolen any number of times.'} />
      {rules.freeze && <div className="-mt-1 pl-16"><p className="mb-1 font-pixel text-xl">Steals before freezing</p><Stepper label="Steals before a gift freezes" value={rules.max_steals} min={1} max={6} onChange={(max_steals) => set({ max_steals })} /></div>}
      <Toggle on={rules.steal_backs} onChange={(steal_backs) => set({ steal_backs })} label="Allow immediate steal-backs" help={rules.steal_backs ? 'You can grab your gift straight back.' : 'A gift stolen this turn is safe until the next turn.'} />
      <Toggle on={rules.final_turn} onChange={(final_turn) => set({ final_turn })} label="First player gets a last turn" help="They had the least choice, so they may swap once at the end." />
      <Toggle on={rules.host_assist} onChange={(host_assist) => set({ host_assist })} label="Host can move for others" help="Handy when someone’s phone dies." />
    </div>
  );
}
