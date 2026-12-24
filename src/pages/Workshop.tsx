import { WRAPS } from '../pixel/draw';
import { SCARF_NAMES } from '../pixel/palette';
import { Glyph, Parcel, Sprite } from '../pixel/Sprite';
import { GLYPHS, RAW, VILLAGERS, grid, type GlyphName, type SpriteName } from '../pixel/sprites';

/** Every sprite in the town, drawn live from its character grid. */
export default function Workshop() {
  const props = (Object.keys(RAW) as SpriteName[]).filter((n) => !VILLAGERS.includes(n as never));
  return (
    <main style={{ padding: 24, display: 'grid', gap: 24, background: '#f5ebd8', color: '#26303d' }}>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        {VILLAGERS.map((v, i) => <Sprite key={v} name={v} scarf={SCARF_NAMES[i % 6]} scale={6} idle label={v} />)}
      </div>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', background: '#34475c', padding: 14 }}>
        {props.map((p) => <Sprite key={p} name={p} scale={grid(p)[0].length > 16 ? 4 : 5} label={p} />)}
      </div>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        {WRAPS.map((w, i) => <Parcel key={w.name} wrap={i} scale={6} label={w.name} />)}
      </div>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        {(Object.keys(GLYPHS) as GlyphName[]).map((g) => <Glyph key={g} name={g} scale={4} label={g} />)}
      </div>
    </main>
  );
}
