import { useMemo } from 'react';
import { Parcel } from '../pixel/Sprite';
import { qrModules, QUIET, type Module } from '../lib/qr';

const SCALE = 4;

/** A scannable code drawn on the same pixel grid as the rest of the town. */
export function QrCode({ text, label }: { text: string; label: string }) {
  const { full, dots, eyes, parcel } = useMemo(() => {
    const m = qrModules(text);
    const path = (kind: Module) => m.flatMap((row, y) => row.map((c, x) => (c === kind ? `M${x + QUIET} ${y + QUIET}h1v1h-1z` : ''))).join('');
    return { full: m.length + QUIET * 2, dots: path('dot'), eyes: path('eye'), parcel: m.length >= 33 };
  }, [text]);
  const side = full * SCALE;
  return (
    <div role="img" aria-label={label} className="pix shrink-0" style={{ ['--fill' as string]: 'var(--color-paper-100)' }}>
      <div className="relative" style={{ width: side, height: side }}>
        <svg aria-hidden="true" viewBox={`0 0 ${full} ${full}`} width={side} height={side} shapeRendering="crispEdges" className="block">
          <path d={dots} fill="var(--color-pine-900)" /><path d={eyes} fill="var(--color-berry-700)" />
        </svg>
        {parcel && <Parcel wrap={1} scale={2} className="absolute!" style={{ left: side / 2 - 16, top: side / 2 - 16 }} />}
      </div>
    </div>
  );
}
