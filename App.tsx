import React, { lazy, Suspense, useState } from 'react';
import { DemoApp } from './demo/DemoApp';
import { isSupabaseConfigured } from './lib/config';

const SupabaseApp = lazy(() => import('./components/SupabaseApp'));

function App() {
  const [demoMode, setDemoMode] = useState(
    () => new URLSearchParams(window.location.search).get('mode') !== 'live',
  );

  if (demoMode || !isSupabaseConfigured) {
    return (
      <DemoApp
        backendAvailable={isSupabaseConfigured}
        onOpenBackend={() => setDemoMode(false)}
      />
    );
  }

  return (
    <Suspense
      fallback={(
        <div className="min-h-screen w-full bg-[#0c0a1a]" aria-label="正在加载真实后端模式" />
      )}
    >
      <SupabaseApp onEnterDemo={() => setDemoMode(true)} />
    </Suspense>
  );
}

export default App;
