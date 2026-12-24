import { lazy, Suspense, useEffect } from 'react';
import { useRoute } from './lib/router';
import Landing from './pages/Landing';
import { Loading } from './ui/kit';
import { Toasts } from './ui/Toasts';

const NewExchange = lazy(() => import('./pages/NewExchange'));
const Exchange = lazy(() => import('./pages/Exchange'));
const Join = lazy(() => import('./pages/Join'));
const Workshop = lazy(() => import('./pages/Workshop'));

export default function App() {
  const [page = '', arg, tab] = useRoute();
  useEffect(() => { window.scrollTo(0, 0); }, [page, arg]);
  return (
    <>
      <Suspense fallback={<Loading />}>
        {page === 'new' ? <NewExchange key={arg} kind={arg} /> : page === 'join' ? <Join code={arg} /> : page === 'x' && arg ? <Exchange key={arg} id={arg} tab={tab} /> : page === 'workshop' ? <Workshop /> : <Landing />}
      </Suspense>
      <Toasts />
    </>
  );
}
