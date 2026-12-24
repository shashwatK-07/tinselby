import { WRAPS } from '../pixel/draw';
import { SCARF_NAMES } from '../pixel/palette';
import { Glyph, Parcel, Sprite } from '../pixel/Sprite';
import { Footer, Header, Wall } from '../ui/Shell';
import { GLYPHS, RAW, VILLAGERS, grid, type GlyphName, type SpriteName } from '../pixel/sprites';

/** Every sprite in the town, drawn live from its character grid. */
export default function Workshop() {
  const props = (Object.keys(RAW) as SpriteName[]).filter((n) => !VILLAGERS.includes(n as never));
  return (
    <Wall place="town" title="Sprite workshop"><div className="bg-night-800"><Header /></div>
    <main className="mx-auto grid w-full max-w-5xl gap-8 px-4 py-8">
      <div><h1 className="text-5xl">The sprite workshop</h1><p className="mt-2 max-w-xl">Everything in town is typed out by hand as a grid of letters, one letter per pixel, and drawn from the same small box of paints.</p></div>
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
    </main><Footer /></Wall>
  );
}
