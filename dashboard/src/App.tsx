import type { Session } from '@supabase/supabase-js';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Frame } from './components/Frame.tsx';
import { Notice } from './components/Notice.tsx';
import { DetailSkeleton, ListSkeleton, ProductsSkeleton } from './components/Skeleton.tsx';
import { readLanguage, translator } from './i18n/index.ts';
import { restoreSession } from './lib/auth.ts';
import { parseRoute } from './lib/route.ts';
import { SESSION_KEY, supabase } from './lib/supabase.ts';
import { Panel } from './pages/Panel.tsx';

// En desarrollo y sin base, el panel se ve con productos de ejemplo. La
// condición es fija al compilar: en producción este código no existe.
const Example = import.meta.env.DEV ? lazy(() => import('./dev/Example.tsx')) : null;

export function App() {
  const [session, setSession] = useState<Session | null>();
  const language = readLanguage();
  const t = translator(language);

  useEffect(() => {
    if (supabase) void restoreSession(supabase, SESSION_KEY).then((restored) => setSession(restored.session));
  }, []);

  if (!supabase && Example) {
    return (
      <Suspense>
        <Example />
      </Suspense>
    );
  }
  if (supabase && session) return <Panel client={supabase} />;
  if (supabase && session === undefined) {
    const { page } = parseRoute(location.pathname);
    return (
      <Frame t={t} language={language}>
        {page === 'monitor' ? <DetailSkeleton /> : page === 'products' ? <ProductsSkeleton /> : <ListSkeleton />}
      </Frame>
    );
  }
  return (
    <Frame t={t} language={language}>
      {/* El acceso con enlace es la siguiente porción (T-007.1). */}
      {supabase ? <p>{t('app.tagline')}</p> : <Notice text={t('auth.unavailable')} />}
    </Frame>
  );
}
