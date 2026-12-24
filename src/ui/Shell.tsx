import { useEffect, useMemo, type ReactNode } from 'react';
import { setMusic, useMusic } from '../lib/music';
import { setPrefs, usePrefs } from '../lib/prefs';
import { Ice } from './Frost';
import { wallpaper } from '../pixel/scenes/rooms';
import { Glyph } from '../pixel/Sprite';
import type { GlyphName } from '../pixel/sprites';

export type Place = 'town' | 'post' | 'trade';

function Switch({ on, icon, off, label, onClick }: { on: boolean; icon: GlyphName; off?: GlyphName; label: string; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} aria-label={label} title={label} onClick={onClick}
      className={`relative grid h-11 w-11 place-items-center transition-opacity ${on ? '' : 'opacity-55'} hover:opacity-100`}>
      <Glyph name={on ? icon : off ?? icon} scale={2} />
      {!on && !off && <span className="absolute h-[2px] w-7 rotate-45 bg-current" />}
    </button>
  );
}

/** Can't be selected or scrolled from, so a finger can sweep along the icicles. */
export function Header({ over, bare, children }: { over?: boolean; /** the page already shows the wordmark */ bare?: boolean; children?: ReactNode }) {
  const { snow, sound, music } = usePrefs(), playing = useMusic();
  return (
    <header className={`${over ? 'absolute inset-x-0 top-0 z-20' : 'relative'} touch-none text-paper-200 select-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none]`}>
      <Ice max={over ? 25 : 16} />
      <div className="relative mx-auto flex max-w-6xl items-center gap-1 px-4 py-2 sm:px-6">
        <a href="#/" draggable={false} aria-hidden={bare} tabIndex={bare ? -1 : undefined} className={`${bare ? 'invisible' : ''} mr-auto font-carol text-[34px] leading-none text-paper-100 no-underline hover:text-butter-200`}>Tinselby</a>
        {children}
        <Switch on={snow} icon="snow" label={snow ? 'Snow and icicles are out. Clear them away' : 'Bring back the snow and icicles'} onClick={() => setPrefs({ snow: !snow })} />
        <Switch on={music} icon="music" label={playing ? 'Music is playing. Stop it' : music ? 'Music is on and starts when you tap' : 'Play music'} onClick={() => setMusic(!playing)} />
        <Switch on={sound} icon="sound" off="mute" label={sound ? 'Sound effects are on. Turn them off' : 'Turn sound effects on'} onClick={() => setPrefs({ sound: !sound })} />
      </div>
    </header>
  );
}

/** The wall behind everything. */
export function Wall({ place, children, title }: { place: Place; children: ReactNode; title?: string }) {
  const tile = useMemo(() => wallpaper(place), [place]);
  useEffect(() => {
    document.title = title ? `${title} · Tinselby` : 'Tinselby · the little gift exchange';
    const bg = { town: '#dce7eb', post: '#1f4335', trade: '#263547' }[place];
    document.body.style.backgroundColor = bg;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', place === 'town' ? '#1f2b3d' : bg);
  }, [place, title]);
  return <div className="wall flex min-h-dvh flex-col" style={{ backgroundImage: `url(${tile})` }}>{children}</div>;
}

export function Footer({ dark }: { dark?: boolean }) {
  return (
    <footer className={`mt-auto px-5 pt-16 pb-8 text-center text-sm ${dark ? 'text-paper-300' : 'text-night-700'}`}>
      <p>Tinselby is drawn by hand, one pixel at a time. <a className="underline underline-offset-3" href="#/workshop">See the sprite workshop</a> or <a className="underline underline-offset-3" href="https://github.com/shashwatK-07/tinselby">read the source</a>.</p>
    </footer>
  );
}
