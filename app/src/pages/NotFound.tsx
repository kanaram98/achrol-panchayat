import { House, SearchX } from 'lucide-react';
import { Link } from 'react-router';
import { useLang } from '../lib/i18n';
import { usePageTitle } from '../lib/hooks';

export default function NotFound() {
  const { t } = useLang();
  usePageTitle(t('notFound.title'));
  return (
    <div className="empty" style={{ padding: '64px 16px' }}>
      <SearchX />
      <h1 style={{ fontSize: 22 }}>{t('notFound.title')}</h1>
      <p className="subtle">{t('notFound.text')}</p>
      <Link className="btn btn-primary" to="/" style={{ marginTop: 16 }}><House />{t('notFound.home')}</Link>
    </div>
  );
}
