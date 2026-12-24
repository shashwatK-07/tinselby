import './index.css';
import { createRoot } from 'react-dom/client';
import { Stage } from './pixel/Stage';
import { paintVillage } from './pixel/scenes/village';
import Workshop from './pages/Workshop';
const h = location.hash;
createRoot(document.getElementById('root')!).render(h === '#sheet' ? <Workshop /> :
  <div style={{ height: '88vh', position: 'relative' }}><Stage label="village" className="stage" paint={(c, f) => paintVillage(c, f, h === '#post' ? 'post' : h === '#trade' ? 'trade' : null)} /></div>);
