import { CATEGORIES, categoryShort } from '../data/categories';
import { shortDate } from '../lib/format';
import type { Kind, Section, SectionName, Villager, Visibility } from '../lib/types';
import { Glyph, Sprite, Tag } from './kit';

export const section = <K extends SectionName>(all: Section[], who: string, name: K) =>
  all.find((s) => s.participant_id === who && s.section === name) as Section<K> | undefined;

export function visibilityText(v: Visibility, from: string | null, kind: Kind): string {
  switch (v) {
    case 'everyone': return 'Everyone in this exchange can read this.';
    case 'santa': return 'Only your Secret Santa can read this, once names are handed out. The host can’t.';
    case 'host': return kind === 'santa' ? 'Only the host can read this. Your Santa can’t.' : 'Only the host can read this.';
    case 'me': return 'Nobody else can read this. We only use it to spot gifts you’d like.';
    case 'date': return from ? `Sealed for everyone, ${kind === 'santa' ? 'your Santa included, ' : ''}until ${shortDate(from)}. Then the whole exchange can read it.` : 'Sealed for everyone until a date you pick.';
  }
}

export const CategoryBadge = ({ id, rank }: { id: string; rank?: number }) => (
  <li className="flex items-center gap-2"><Sprite name={CATEGORIES.find((c) => c.id === id)?.id ?? 'misc'} scale={2} /><span>{categoryShort(id)}{rank === 0 && <Glyph name="heart" scale={1} className="ml-2 text-berry-600" label="favourite" />}</span></li>
);

const safeLink = (l: string) => /^https?:\/\//i.test(l);
const host = (l: string) => { try { return new URL(l).hostname.replace(/^www\./, ''); } catch { return 'link'; } };

/** One villager's wishlist, exactly as much of it as you may read. */
export function Wishlist({ who, sections }: { who: Villager; sections: Section[] }) {
  const wishes = section(sections, who.id, 'wishes'), tastes = section(sections, who.id, 'tastes'), limits = section(sections, who.id, 'limits');
  const t = tastes?.data, l = limits?.data;
  const words = (title: string, list: string[] | undefined, tone: string) => !!list?.length && (
    <div><p className="mb-1.5 font-pixel text-[19px] leading-none">{title}</p><div className="flex flex-wrap gap-1.5">{list.map((x) => <Tag key={x} plain tone={tone} className="font-sans! text-[15px]!">{x}</Tag>)}</div></div>
  );
  const anyTastes = t && (t.categories.length || t.interests.length || t.colors.length || t.brands.length);
  const anyLimits = l && (l.dislikes.length || l.owned.length);

  return (
    <div className="grid gap-4">
      {wishes?.data.items.length ? (
        <div className="pix note">
          <p className="absolute top-2 right-4 left-[46px] truncate font-pixel text-[19px] leading-6 text-berry-700">Dear Santa…</p>
          <ul>
            {wishes.data.items.map((w, i) => (
              <li key={i} className="wrap-break-word">
                {w.title}
                {safeLink(w.link) && <> <a className="font-sans text-sm text-berry-700 underline underline-offset-2" href={w.link} target="_blank" rel="noreferrer noopener">{host(w.link)}</a></>}
                {w.note && <span className="block pl-5 text-[18px] text-mute">{w.note}</span>}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {anyTastes ? (
        <div className="grid gap-4">
          {t.categories.length > 0 && <ul className="flex flex-wrap gap-x-5 gap-y-2">{t.categories.map((c, i) => <CategoryBadge key={c} id={c} rank={i} />)}</ul>}
          {words('Into', t.interests, 'var(--color-pine-100)')}
          {words('Colours', t.colors, 'var(--color-night-100)')}
          {words('Brands', t.brands, 'var(--color-paper-300)')}
        </div>
      ) : null}
      {anyLimits ? (
        <div className="grid gap-4 border-l-[6px] border-berry-500 pl-4">
          {words('Please, no', l.dislikes, 'var(--color-berry-100)')}
          {words('Already has', l.owned, 'var(--color-paper-300)')}
        </div>
      ) : null}
      {!wishes?.data.items.length && !anyTastes && !anyLimits && (
        <p className="flex items-center gap-3 text-mute"><Sprite name="envelope" scale={2} /><span>{who.has_list ? `${who.name} has written a list, but it isn’t yours to read.` : `${who.name} hasn’t written a list yet.`}</span></p>
      )}
      {who.has_list && (wishes || anyTastes || anyLimits) && (!wishes || !tastes || !limits) && <p className="help flex items-center gap-2"><Glyph name="lock" scale={1} />Some of this list is sealed.</p>}
    </div>
  );
}
