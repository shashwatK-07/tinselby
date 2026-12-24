import { lazy, Suspense, useEffect } from 'react';
import { useRoute } from './lib/router';
import Landing from './pages/Landing';
import { FrostLayer } from './ui/Frost';
import { Loading } from './ui/kit';
import { PracticeRibbon } from './ui/Practice';
import { Toasts } from './ui/Toasts';

const NewExchange = lazy(() => import('./pages/NewExchange'));
const Exchange = lazy(() => import('./pages/Exchange'));
const Join = lazy(() => import('./pages/Join'));
const Return = lazy(() => import('./pages/Return'));
const Workshop = lazy(() => import('./pages/Workshop'));

export default function App() {
  const [page = '', arg, tab] = useRoute();
  useEffect(() => { window.scrollTo(0, 0); }, [page, arg]);
  return (
    <>
      <PracticeRibbon />
      <Suspense fallback={<Loading />}>
        {page === 'new' ? <NewExchange key={arg} kind={arg} /> : page === 'join' ? <Join code={arg} /> : page === 'x' && arg ? <Exchange key={arg} id={arg} tab={tab} /> : page === 'return' && arg ? <Return key={arg} code={arg} /> : page === 'workshop' ? <Workshop /> : <Landing />}
      </Suspense>
      <FrostLayer />
      <Toasts />
    </>
  );
}
