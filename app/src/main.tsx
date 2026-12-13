import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import '@fontsource/noto-sans-devanagari/400.css';
import '@fontsource/noto-sans-devanagari/600.css';
import '@fontsource/noto-sans-devanagari/700.css';
import '@fontsource/noto-sans-devanagari/800.css';
import './styles/index.css';
import './lib/i18n';
import { routes } from './routes';
import { registerSW } from 'virtual:pwa-register';

const router = createBrowserRouter(routes);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);

// Service worker: offline app shell; updates install silently and apply on next open.
if ('serviceWorker' in navigator) registerSW({ immediate: true });
