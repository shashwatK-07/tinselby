import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react';
import { countdownLine, timeLeft } from '../lib/format';
import { sfx } from '../lib/sfx';
import { Glyph, Parcel, Sprite } from '../pixel/Sprite';
import type { GlyphName } from '../pixel/sprites';

type Tone = 'paper' | 'berry' | 'pine' | 'butter' | 'night';
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone; small?: boolean; icon?: GlyphName; busy?: boolean };

export function Button({ tone = 'paper', small, icon, busy, className = '', children, onClick, disabled, type = 'button', ...rest }: BtnProps) {
  return (
    <button type={type} disabled={disabled || busy} aria-busy={busy || undefined}
      className={`pix btn ${tone === 'paper' ? '' : `btn-${tone}`} ${small ? 'btn-sm' : ''} ${className}`}
      onClick={(e) => { sfx('tick'); onClick?.(e); }} {...rest}>
      {busy ? <span className="blink"><Glyph name="snow" scale={2} /></span> : icon && <Glyph name={icon} scale={2} />}
      <span>{children}</span>
    </button>
  );
}

export function LinkButton({ href, tone = 'paper', small, icon, className = '', children, ...rest }:
  { href: string; tone?: Tone; small?: boolean; icon?: GlyphName; className?: string; children: ReactNode } & Record<`on${string}`, unknown>) {
  return (
    <a href={href} className={`pix btn ${tone === 'paper' ? '' : `btn-${tone}`} ${small ? 'btn-sm' : ''} ${className}`} {...rest}>
      {icon && <Glyph name={icon} scale={2} />}<span>{children}</span>
    </a>
  );
}

export function Panel({ className = '', children, style, as: As = 'section' }: { className?: string; children: ReactNode; style?: CSSProperties; as?: 'section' | 'div' | 'article' | 'li' }) {
  return <As className={`pix panel ${className}`} style={style}>{children}</As>;
}

/** Paper panel with a coloured title bar. */
export function Window({ title, icon, bar, children, className = '', body = 'p-5 sm:p-6', aside, level: Title = 'h2' }:
  { title: string; icon?: GlyphName; bar?: string; children: ReactNode; className?: string; body?: string; aside?: ReactNode; level?: 'h1' | 'h2' }) {
  return (
    <section className={`pix window ${className}`} style={bar ? ({ '--bar': bar } as CSSProperties) : undefined}>
      <header className="bar">
        {icon && <Glyph name={icon} scale={2} />}
        <Title className="flex-1 pt-0.5 text-[22px]">{title}</Title>
        {aside}
      </header>
      <div className={`${body} flex-1`}>{children}</div>
    </section>
  );
}

export function Tag({ children, tone = '#eacb83', plain, className = '' }: { children: ReactNode; tone?: string; plain?: boolean; className?: string }) {
  return <span className={`tag ${plain ? 'tag-plain' : ''} ${className}`} style={{ '--tag': tone } as CSSProperties}>{children}</span>;
}

export function Rule({ className = '' }: { className?: string }) {
  return <div aria-hidden className={`rule ${className}`} />;
}

export function Field({ label, help, error, optional, children }: {
  label: string; help?: ReactNode; error?: string | null; optional?: boolean; children: (p: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode;
}) {
  const id = useId();
  const note = error ? `${id}-e` : help ? `${id}-h` : undefined;
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="label">{label}{optional && <span className="ml-2 text-[17px] text-mute">optional</span>}</label>
      {children({ id, 'aria-describedby': note, 'aria-invalid': error ? true : undefined })}
      {error ? <p id={`${id}-e`} role="alert" className="mt-1.5 text-sm font-medium text-berry-700">{error}</p>
        : help ? <p id={`${id}-h`} className="help mt-1.5">{help}</p> : null}
    </div>
  );
}

/** Big friendly on/off switch. */
export function Toggle({ on, onChange, label, help, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; help?: string; disabled?: boolean }) {
  const id = useId();
  return (
    <div className={`flex items-start gap-3 ${disabled ? 'opacity-55' : ''}`}>
      <button type="button" role="switch" aria-checked={on} aria-labelledby={id} disabled={disabled}
        onClick={() => { sfx('tick'); onChange(!on); }}
        className="pix mt-1 h-7 w-13 shrink-0" style={{ '--fill': on ? 'var(--color-pine-500)' : 'var(--color-paper-400)' } as CSSProperties}>
        <span className="absolute top-[3px] h-[22px] w-[20px] transition-[left] duration-150" style={{ left: on ? 29 : 3, background: 'var(--color-paper-100)', boxShadow: 'inset 0 -3px 0 var(--color-paper-400), 0 0 0 3px var(--color-line)' }} />
        <span className="absolute -inset-x-1 -inset-y-2.5" />
      </button>
      <span id={id} className="min-w-0 cursor-pointer" onClick={() => !disabled && onChange(!on)}>
        <span className="block font-pixel text-[21px] leading-tight">{label}</span>
        {help && <span className="help block">{help}</span>}
      </span>
    </div>
  );
}

export function Stepper({ value, min, max, onChange, label, disabled }: { value: number; min: number; max: number; onChange: (n: number) => void; label: string; disabled?: boolean }) {
  return (
    <div className={`flex items-center gap-3 ${disabled ? 'opacity-55' : ''}`} role="group" aria-label={label}>
      <Button small icon="minus" aria-label={`Fewer: ${label}`} disabled={disabled || value <= min} onClick={() => onChange(value - 1)} />
      <output className="min-w-9 text-center font-pixel text-3xl leading-none" aria-live="polite">{value}</output>
      <Button small icon="plus" aria-label={`More: ${label}`} disabled={disabled || value >= max} onClick={() => onChange(value + 1)} />
    </div>
  );
}

/** Type a word, press Enter or comma, get a tag. */
export function TagInput({ values, onChange, placeholder, tone, max = 12, ...aria }: {
  values: string[]; onChange: (v: string[]) => void; placeholder: string; tone?: string; max?: number; id?: string; 'aria-describedby'?: string;
}) {
  const [text, setText] = useState('');
  const latest = useRef(values); latest.current = values;
  const add = (raw: string) => {
    const next = [...latest.current];
    for (const v of raw.split(',').map((s) => s.trim().slice(0, 60)).filter(Boolean)) {
      if (next.length < max && !next.some((n) => n.toLowerCase() === v.toLowerCase())) next.push(v);
    }
    setText('');
    if (next.length !== latest.current.length) onChange(next);
  };
  return (
    <div>
      <div className="flex gap-1">
        <input {...aria} className="field min-w-0 flex-1" value={text} placeholder={values.length >= max ? 'That’s plenty!' : placeholder} disabled={values.length >= max} enterKeyHint="done"
          onChange={(e) => (e.target.value.includes(',') ? add(e.target.value) : setText(e.target.value))}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(text); } else if (e.key === 'Backspace' && !text && values.length) onChange(values.slice(0, -1)); }}
          onBlur={() => text.trim() && add(text)} />
        {text.trim() && <Button small icon="plus" aria-label="Add" onMouseDown={(e) => e.preventDefault()} onClick={() => add(text)} />}
      </div>
      {values.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {values.map((v) => (
            <li key={v} className="drop-in max-w-full"><Tag tone={tone} className="max-w-full"><span className="truncate">{v}</span>
              <button type="button" aria-label={`Remove ${v}`} className="-my-2 -mr-2 grid h-10 w-8 place-items-center opacity-70 hover:opacity-100" onClick={() => onChange(values.filter((x) => x !== v))}><Glyph name="cross" scale={1} /></button>
            </Tag></li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function CopyButton({ text, children, tone, small, share }: { text: string; children: string; tone?: Tone; small?: boolean; share?: { title: string; text: string } }) {
  const [done, setDone] = useState(false);
  const canShare = !!share && 'share' in navigator && matchMedia('(pointer: coarse)').matches;
  return (
    <Button tone={tone} small={small} icon={done ? 'check' : canShare ? 'up' : 'copy'} onClick={async () => {
      if (canShare) { try { await navigator.share({ ...share, url: text }); } catch { /* closed the sheet */ } return; }
      try { await navigator.clipboard.writeText(text); }
      catch { window.prompt('Copy this:', text); }
      setDone(true); setTimeout(() => setDone(false), 1800);
    }}>{done ? 'Copied!' : children}</Button>
  );
}

export function Loading({ children = 'Stoking the fire…', dark }: { children?: string; dark?: boolean }) {
  return (
    <div role="status" className={`grid place-items-center gap-4 py-20 ${dark ? 'text-paper-200' : ''}`}>
      <div className="flex gap-3">{[0, 1, 2].map((i) => <span key={i} className="bob" style={{ animationDelay: `${i * 160}ms` }}><Parcel wrap={i} scale={3} /></span>)}</div>
      <p className="font-pixel text-2xl">{children}</p>
    </div>
  );
}

/** Native dialog, so focus trapping and Escape come for free. */
export function Modal({ open, onClose, title, icon, children, bar }: { open: boolean; onClose: () => void; title: string; icon?: GlyphName; children: ReactNode; bar?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-label={title} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto max-h-[92dvh] w-[min(560px,calc(100vw-24px))] overflow-x-hidden overflow-y-auto bg-transparent p-1.5 text-ink backdrop:bg-night-900/70">
      {open && (
        <div className="drop-in"><Window title={title} icon={icon} bar={bar}
          aside={<button type="button" onClick={onClose} aria-label="Close" className="-my-1 -mr-1 grid h-10 w-10 place-items-center hover:opacity-75"><Glyph name="cross" scale={2} /></button>}>{children}</Window></div>
      )}
    </dialog>
  );
}

function Digits({ value, label }: { value: number; label: string }) {
  const text = String(Math.min(value, 999)).padStart(2, '0');
  return (
    <div className="text-center">
      <div className="flex gap-[3px]">
        {[...text].map((d, i) => <span key={i} className="clock-digit grid h-[1.12em] w-[0.72em] place-items-center overflow-hidden text-[length:var(--digit)] leading-none"><span key={d} className="digit-flip pt-[0.06em]">{d}</span></span>)}
      </div>
      <div className="mt-1.5 font-pixel text-[17px] leading-none text-paper-300">{label}</div>
    </div>
  );
}

export const useNow = (ms = 1000) => {
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(i); }, [ms]);
  return now;
};

/** The town clock: a wooden-framed digital countdown. */
export function TownClock({ to, title, size = 'big', line = true }: { to: string; title?: string; size?: 'big' | 'small'; line?: boolean }) {
  const now = useNow();
  const { days, hours, minutes, past } = timeLeft(to, now);
  const colon = <span aria-hidden className={`pt-[0.05em] font-pixel text-[length:var(--digit)] leading-none text-butter-400 ${past ? '' : 'blink'}`}>:</span>;
  return (
    <div className="pix inline-block max-w-full" style={{ '--fill': 'var(--color-bark-600)', '--digit': size === 'big' ? 'clamp(46px, 12vw, 72px)' : '38px', padding: size === 'big' ? 12 : 8 } as CSSProperties}>
      <div className="bg-[#2b2530] px-4 pt-3 pb-3 shadow-[inset_0_4px_0_#1a161f]" role="timer" aria-label={past ? 'The exchange has started' : `${days} days, ${hours} hours and ${minutes} minutes to go`}>
        {title && <p className="mb-2 truncate text-center font-pixel text-xl leading-none text-paper-200">{title}</p>}
        <div className="flex justify-center gap-2" aria-hidden><Digits value={days} label={days === 1 ? 'day' : 'days'} />{colon}<Digits value={hours} label={hours === 1 ? 'hour' : 'hours'} />{colon}<Digits value={minutes} label={minutes === 1 ? 'minute' : 'minutes'} /></div>
        {line && <p className="mx-auto mt-3 max-w-72 text-center text-sm leading-snug text-paper-300">{countdownLine(to, now)}</p>}
      </div>
    </div>
  );
}

export function Empty({ sprite, title, children }: { sprite: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-3 px-2 py-6 text-center">
      {sprite}<h3 className="text-[26px]">{title}</h3><div className="max-w-md text-mute">{children}</div>
    </div>
  );
}
export { Glyph, Parcel, Sprite };
