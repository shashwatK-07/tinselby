import './index.css';
import { createRoot } from 'react-dom/client';
import { Stage } from './pixel/Stage';
import { paintPostOffice, paintTradingPost, wallpaper, type Guest } from './pixel/scenes/rooms';
import { VILLAGERS } from './pixel/sprites';
import { SCARF_NAMES } from './pixel/palette';
const g: Guest[] = VILLAGERS.map((v, i) => ({ villager: v, scarf: SCARF_NAMES[i % 6] }));
const s = (w: number) => (w < 640 ? 2 : 3);
createRoot(document.getElementById('root')!).render(<div>
  <div style={{ height: innerWidth < 640 ? 176 : 252 }}><Stage label="p" scale={s} className="stage" paint={(c, f) => paintPostOffice(c, f, g)} /></div>
  <div style={{ height: 60, background: `url(${wallpaper('post')}) 0 0/96px`, imageRendering: 'pixelated' }} />
  <div style={{ height: innerWidth < 640 ? 176 : 252 }}><Stage label="t" scale={s} className="stage" paint={(c, f) => paintTradingPost(c, f, g)} /></div>
  <div style={{ height: 60, background: `url(${wallpaper('trade')}) 0 0/96px`, imageRendering: 'pixelated' }} />
  <div style={{ height: 60, background: `url(${wallpaper('town')}) 0 0/96px`, imageRendering: 'pixelated' }} /></div>);
