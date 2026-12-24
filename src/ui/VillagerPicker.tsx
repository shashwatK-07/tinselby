import { SCARF_NAMES, SCARVES, type Scarf } from '../pixel/palette';
import { VILLAGERS, type VillagerName } from '../pixel/sprites';
import { Sprite } from '../pixel/Sprite';
import { sfx } from '../lib/sfx';

/** Choose who you are in the village. */
export function VillagerPicker({ villager, scarf, onChange }: { villager: VillagerName; scarf: Scarf; onChange: (v: VillagerName, s: Scarf) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="label">Pick your villager</legend>
      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
        {VILLAGERS.map((v) => {
          const on = v === villager;
          return (
            <label key={v} className="pix grid place-items-center px-1 pt-2.5 pb-1.5 has-focus-visible:outline-3 has-focus-visible:outline-butter-600" style={{ ['--fill' as string]: on ? 'var(--color-butter-400)' : 'var(--color-paper-100)', ['--edge' as string]: on ? 'var(--color-line)' : 'var(--color-bark-200)' }}>
              <input type="radio" name="villager" className="sr-only" checked={on} onChange={() => { sfx('tick'); onChange(v, scarf); }} aria-label={v} />
              <Sprite name={v} scarf={scarf} scale={3} idle={on} />
            </label>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1" role="radiogroup" aria-label="Scarf colour">
        <span className="mr-2 font-pixel text-xl">Scarf</span>
        {SCARF_NAMES.map((s) => (
          <label key={s} className="grid h-11 w-10 place-items-center" title={s}>
            <input type="radio" name="scarf" className="peer sr-only" checked={s === scarf} onChange={() => { sfx('tick'); onChange(villager, s); }} aria-label={s} />
            <span className="grid h-7 w-7 place-items-center shadow-[0_0_0_3px_var(--color-line)] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-butter-600" style={{ background: `linear-gradient(${SCARVES[s][0]} 65%, ${SCARVES[s][1]} 0)` }}>
              {s === scarf && <span className="h-2.5 w-2.5 bg-paper-100 shadow-[0_0_0_3px_var(--color-line)]" />}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
