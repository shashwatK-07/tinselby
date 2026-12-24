import { useState, type FormEvent, type ReactNode } from 'react';
import { SCARF_NAMES } from '../pixel/palette';
import { VILLAGERS } from '../pixel/sprites';
import type { Profile } from '../lib/types';
import { Button, Field } from './kit';
import { sayOops } from './Toasts';
import { VillagerPicker } from './VillagerPicker';

const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
export const blankProfile = (): Profile => ({ name: '', blurb: '', email: '', villager: pick(VILLAGERS), scarf: pick(SCARF_NAMES) });
export const validEmail = (e: string) => !e || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

export function ProfileFields({ value, onChange, tried }: { value: Profile; onChange: (p: Profile) => void; tried: boolean }) {
  const set = (x: Partial<Profile>) => onChange({ ...value, ...x });
  return (
    <div className="grid gap-5">
      <Field label="Your name" error={tried && !value.name.trim() ? 'The postmaster needs something to call you.' : null}>
        {(a) => <input {...a} className="field" value={value.name} maxLength={40} autoComplete="given-name" placeholder="What do your friends call you?" onChange={(e) => set({ name: e.target.value })} />}
      </Field>
      <VillagerPicker villager={value.villager} scarf={value.scarf} onChange={(villager, scarf) => set({ villager, scarf })} />
      <Field label="A line about you" optional>
        {(a) => <input {...a} className="field" value={value.blurb} maxLength={140} placeholder="Owns eleven mugs. Wants a twelfth." onChange={(e) => set({ blurb: e.target.value })} />}
      </Field>
      <Field label="Email" optional help="Only you and the host can see this. Tinselby never sends mail." error={tried && !validEmail(value.email.trim()) ? 'That address looks unfinished.' : null}>
        {(a) => <input {...a} className="field" type="email" inputMode="email" value={value.email} maxLength={200} autoComplete="email" onChange={(e) => set({ email: e.target.value })} />}
      </Field>
    </div>
  );
}

export function ProfileForm({ start, action, onSubmit, extra }: { start: Profile; action: string; onSubmit: (p: Profile) => Promise<void>; extra?: ReactNode }) {
  const [p, setP] = useState(start);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setTried(true);
    if (!p.name.trim() || !validEmail(p.email.trim())) return;
    setBusy(true);
    try { await onSubmit({ ...p, name: p.name.trim(), blurb: p.blurb.trim(), email: p.email.trim() }); } catch (err) { sayOops(err); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} noValidate>
      <ProfileFields value={p} onChange={setP} tried={tried} />
      <div className="mt-6 flex flex-wrap items-center gap-3"><Button type="submit" tone="berry" icon="check" busy={busy}>{action}</Button>{extra}</div>
    </form>
  );
}
