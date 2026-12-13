// Root of every /staff route: sign-in state, page title, toasts and the staff stylesheet.
import { useCallback, useEffect, useState } from 'react';
import { Outlet, ScrollRestoration } from 'react-router';
import { TitleContext, ToastContext } from '../lib/hooks';
import { useLang } from '../lib/i18n';
import { useL } from './l';
import { StaffProvider } from './auth';
import './staff.css';

export default function StaffRoot() {
  const L = useL();
  const { t } = useLang();
  const showStrip = import.meta.env.VITE_DUMMY_BANNER !== 'false';
  const [title, setTitle] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const setPageTitle = useCallback((v: string) => setTitle(v), []);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    const panel = L('स्टाफ पैनल', 'Staff panel');
    document.title = title ? `${title} · ${panel}` : panel;
  }, [title, L]);
  useEffect(() => {
    document.body.classList.add('admin-body');
    return () => document.body.classList.remove('admin-body');
  }, []);

  return (
    <StaffProvider>
      <TitleContext.Provider value={setPageTitle}>
        <ToastContext.Provider value={showToast}>
          {showStrip && <div className="proto-strip">{t('app.strip')}</div>}
          <Outlet context={title} />
          {toast && <div className="toast" role="status">{toast}</div>}
          <ScrollRestoration />
        </ToastContext.Provider>
      </TitleContext.Provider>
    </StaffProvider>
  );
}
