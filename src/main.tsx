import './index.css';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';

declare global {
  interface Window {
    __yosMounted?: boolean;
    __yosShowFatal?: (title: string, details: string) => void;
    __yosBootErrors?: string[];
  }
}

try {
  const rootEl = document.getElementById('root');
  if (!rootEl) {
    window.__yosShowFatal?.('تعذّر العثور على عنصر التشغيل', 'Missing #root element');
  } else {
    createRoot(rootEl).render(
      <ErrorBoundary>
        <App />
      </ErrorBoundary>,
    );
    window.__yosMounted = true;
  }
} catch (err) {
  const msg =
    err instanceof Error ? `${err.name}: ${err.message}\n${err.stack || ''}` : String(err);
  console.error('[YOSBROS BOOT ERROR]', err);
  window.__yosShowFatal?.('تعذّر تشغيل اللعبة بسبب خطأ أثناء التحميل', msg);
}

if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}

