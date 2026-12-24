import type { CSSProperties } from 'react';
import { glyphUrl, parcelUrl, spriteUrl } from './draw';
import type { Scarf } from './palette';
import { grid, type GlyphName, type SpriteName } from './sprites';

const px: CSSProperties = { imageRendering: 'pixelated', flexShrink: 0, display: 'inline-block' };

type Common = { scale?: number; className?: string; style?: CSSProperties; label?: string };
const a11y = (label?: string) => (label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true as const });

/** A hand-drawn sprite. Sizes are whole multiples of the art, so pixels stay square. */
export function Sprite({ name, scarf, scale = 3, idle, className = '', style, label }:
  Common & { name: SpriteName; scarf?: Scarf; idle?: boolean }) {
  const g = grid(name);
  const w = g[0].length * scale, h = g.length * scale;
  return (
    <span {...a11y(label)} className={`${idle ? 'sprite-idle' : ''} ${className}`}
      style={{ ...px, width: w, height: h, backgroundImage: `url(${spriteUrl(name, scarf)})`,
        backgroundSize: `${w * 2}px ${h}px`, ['--strip' as string]: `${-w * 2}px`, ...style }} />
  );
}

export function Parcel({ wrap, scale = 3, className = '', style, label }: Common & { wrap: number }) {
  return <span {...a11y(label)} className={className}
    style={{ ...px, width: 16 * scale, height: 16 * scale, background: `url(${parcelUrl(wrap)}) 0 0 / 100% 100%`, ...style }} />;
}

/** One-bit icon in the current text colour. */
export function Glyph({ name, scale = 2, className = '', style, label }: Common & { name: GlyphName }) {
  const mask = `url(${glyphUrl(name)}) 0 0 / 100% 100%`;
  return <span {...a11y(label)} className={className}
    style={{ ...px, width: 10 * scale, height: 10 * scale, background: 'currentColor', mask, WebkitMask: mask, ...style }} />;
}
