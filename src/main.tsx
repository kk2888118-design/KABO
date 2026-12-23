import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  try {
    createRoot(rootEl).render(
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const box = document.createElement('div');
    box.setAttribute('dir', 'rtl');
    box.style.cssText =
      'min-height:100vh;background:#0b131d;color:#f1f5f9;display:flex;align-items:center;justify-content:center;padding:24px;font-family:Cairo,sans-serif;text-align:center;';
    const inner = document.createElement('div');
    inner.style.cssText =
      'max-width:420px;background:#131c29;border:1px solid #ef4444;border-radius:16px;padding:24px;';
    const title = document.createElement('h2');
    title.style.cssText = 'font-size:18px;font-weight:700;margin:0 0 8px;';
    title.textContent = 'تعذر تشغيل التطبيق';
    const desc = document.createElement('p');
    desc.style.cssText = 'font-size:12px;color:#cbd5e1;word-break:break-word;margin:0;';
    desc.textContent = msg;
    inner.appendChild(title);
    inner.appendChild(desc);
    box.appendChild(inner);
    rootEl.replaceChildren(box);
  }
}
