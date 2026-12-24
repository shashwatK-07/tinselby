import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { startMusicOnFirstTouch } from './lib/music';

startMusicOnFirstTouch();

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
