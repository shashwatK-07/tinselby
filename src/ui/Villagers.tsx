import { useState } from 'react';
import { api } from '../data/api';
import { absolute, go } from '../lib/router';
import type { View } from '../lib/types';
import { Button, CopyButton, Glyph, Modal, Sprite, Tag, Window } from './kit';
import { ProfileForm } from './ProfileForm';
import { QrCode } from './QrCode';
import { say, sayOops } from './Toasts';
import { Wishlist } from './Wishlist';

export function InviteCard({ view }: { view: View }) {
  const x = view.exchange, link = absolute(`/join/${x.code}`);
  // Practice invitations can't leave this browser, so a code for someone else's camera would lead nowhere.
  const scannable = api.mode === 'live' && x.status === 'open';
  return (
    <div className="grid justify-items-center gap-4 text-center">
      <p className="max-w-sm">{api.mode === 'practice' ? 'This is a practice invitation, so it only opens in this browser. To see it arrive, pick “A new guest…” in the ribbon up top.' : scannable ? 'Send the link to a group chat, read the code out loud, or let someone scan the square.' : 'Send the link to a group chat, or read the code out loud.'}</p>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <p className="pix px-5 pt-3 pb-2 font-pixel text-[clamp(40px,12vw,52px)] leading-none tracking-[0.04em] whitespace-nowrap select-all" style={{ ['--fill' as string]: 'var(--color-butter-200)' }}>{x.code}</p>
        {scannable && <QrCode text={link} label={`QR code that opens the invitation to ${x.name}`} />}
      </div>
      <div className="flex flex-wrap justify-center gap-1">
        <CopyButton tone="berry" text={link} share={{ title: x.name, text: `You’re invited to ${x.name}. Code ${x.code}` }}>Share the link</CopyButton>
        <CopyButton text={x.code}>Copy the code</CopyButton>
      </div>
    </div>
  );
}

export function Villagers({ view, reload }: { view: View; reload: () => Promise<void> }) {
  const x = view.exchange, me = view.people.find((p) => p.id === view.me)!;
  const [editing, setEditing] = useState(false);
  const [key, setKey] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const email = (id: string) => view.emails.find((e) => e.participant_id === id)?.email ?? '';
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
        {view.people.map((p) => (
          <details key={p.id} className="pix group" style={{ ['--fill' as string]: 'var(--color-paper-200)' }}>
            <summary className="flex min-h-18 list-none items-center gap-4 p-3 pr-4 [&::-webkit-details-marker]:hidden">
              <Sprite name={p.villager} scarf={p.scarf} scale={3} className="wiggle-hover" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 font-pixel text-[26px] leading-none"><span className="truncate">{p.name}</span>{p.is_host && <Sprite name="crown" scale={2} label="Host" />}{p.id === view.me && <span className="text-lg text-mute">you</span>}</span>
                {p.blurb && <span className="help mt-1 block truncate">{p.blurb}</span>}
              </span>
              <span className="flex shrink-0 gap-1.5 text-pine-500">{p.has_list && <Glyph name="star" label="Has written a wishlist" />}{p.has_gift && <Glyph name="gift" label="Has a gift on the shelf" />}</span>
              <Glyph name="plus" className="group-open:hidden" /><Glyph name="minus" className="hidden group-open:inline-block" />
            </summary>
            <div className="px-4 pt-1 pb-5 sm:px-6">
              {email(p.id) && <p className="mb-3 text-sm wrap-break-word"><a className="link" href={`mailto:${email(p.id)}`}>{email(p.id)}</a> <span className="text-mute">(only {p.id === view.me ? 'you and the host' : 'you and they'} can see this)</span></p>}
              <Wishlist who={p} sections={view.sections} />
            </div>
          </details>
        ))}
      </div>
      <div className="grid gap-5">
        {x.status === 'open' && <Window title="Invite someone" icon="key" bar="var(--color-pine-500)"><InviteCard view={view} /></Window>}
        <Window title="About you" icon="pencil" bar="var(--color-bark-600)">
          <div className="flex items-center gap-4"><Sprite name={me.villager} scarf={me.scarf} scale={4} idle /><div className="min-w-0"><p className="truncate font-pixel text-3xl leading-none">{me.name}</p>{!me.playing && <Tag plain className="mt-2">Hosting only</Tag>}</div></div>
          <div className="mt-4 flex flex-wrap gap-1"><Button small icon="pencil" onClick={() => setEditing(true)}>Change my look</Button>
            <Button small icon="key" onClick={async () => { try { setKey(await api.returnKey(x.id)); } catch (e) { sayOops(e); } }}>Use another device</Button>
            {!me.is_host && x.status === 'open' && <Button small icon="door" onClick={() => setLeaving(true)}>Leave</Button>}</div>
        </Window>
      </div>
      <Modal open={editing} onClose={() => setEditing(false)} title="Change my look" icon="pencil">
        <ProfileForm start={{ name: me.name, blurb: me.blurb, villager: me.villager, scarf: me.scarf, email: email(me.id) }} action="Save" onSubmit={async (p) => { await api.saveProfile(x.id, p); await reload(); setEditing(false); say('Looking sharp.'); }} />
      </Modal>
      <Modal open={!!key} onClose={() => setKey(null)} title="Your return key" icon="key" bar="var(--color-pine-500)">
        <p>Open this link on your other phone or computer and you’ll walk straight back in as {me.name}. It works once, and making a new key cancels the old one.</p>
        <p className="mt-3 font-medium text-berry-700">Keep it to yourself. Anyone with this link can be you{x.kind === 'santa' ? ', and see who you drew' : ''}.</p>
        <div className="mt-5"><CopyButton tone="berry" text={key ? absolute(`/return/${key}`) : ''} share={{ title: 'My Tinselby return key', text: 'My way back in' }}>Copy my key</CopyButton></div>
      </Modal>
      <Modal open={leaving} onClose={() => setLeaving(false)} title="Leaving so soon?" icon="door">
        <p>Your wishlist{x.kind === 'elephant' ? ' and gift' : ''} will be removed. You can come back with the code while replies are open.</p>
        <div className="mt-5 flex flex-wrap gap-1"><Button tone="berry" onClick={async () => { try { await api.leave(x.id, me.id); say('Safe travels through the snow.'); go('/'); } catch (e) { sayOops(e); } }}>Leave the exchange</Button><Button onClick={() => setLeaving(false)}>Stay</Button></div>
      </Modal>
    </div>
  );
}
