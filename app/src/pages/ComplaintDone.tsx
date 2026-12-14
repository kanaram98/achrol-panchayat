// Receipt after filing. The details come from this phone's own record (lib/complaintFlow);
// opened elsewhere, only the number is shown — complaints themselves are never readable here.
import { Link, useParams } from 'react-router';
import { Check, Copy, House, Info, Search, Share2 } from 'lucide-react';
import { useLang } from '../lib/i18n';
import { usePageTitle, useToast } from '../lib/hooks';
import { longDate, timeOfDay } from '../lib/format';
import { whatsappShare } from '../lib/share';
import { getLastFiled, phoneSpaced } from '../lib/complaintFlow';

export default function ComplaintDone() {
  const { t, lang } = useLang();
  usePageTitle(t('cf.doneTitle'));
  const toast = useToast();
  const { number = '' } = useParams();
  const last = getLastFiled();
  const info = last?.number === number ? last : null;
  const at = info ? new Date(info.at) : null;
  const when = at ? `${longDate(at, lang)}, ${timeOfDay(at, lang)}` : '';

  async function copy() {
    try {
      await navigator.clipboard.writeText(number);
      toast(t('cf.copied'));
    } catch {
      toast(number);
    }
  }
  async function share() {
    const text = t('cf.receipt', { number, date: when || longDate(new Date(), lang) });
    try {
      if (navigator.share) {
        await navigator.share({ title: t('cf.doneTitle'), text });
        return;
      }
    } catch {
      return; // cancelled
    }
    whatsappShare(text, location.origin);
  }

  return (
    <div className="receipt" style={{ paddingTop: 8 }}>
      <section className="card card-l">
        <div className="tick"><Check /></div>
        <h1 style={{ fontSize: 26, marginTop: 22 }}>{t('cf.doneTitle')}</h1>
        <p className="muted" style={{ marginTop: 4 }}>
          {info && !info.anonymous && info.name ? t('cf.doneThanks', { name: info.name }) : t('cf.doneThanksAnon')}
        </p>

        <div className="number">
          <div className="subtle">{t('cf.yourNumber')}</div>
          <div className="n">{number}</div>
          {when && <div className="xs muted">{when}</div>}
        </div>

        {info && (
          <dl className="kv" style={{ textAlign: 'left', marginTop: 18, background: 'var(--bg)', borderRadius: 14, padding: '14px 16px' }}>
            <dt>{t('cf.problem')}</dt><dd>{t(`cf.cat.${info.category}`)}</dd>
            <dt>{t('cf.ward')}</dt><dd>{t('common.ward', { n: info.ward })}{info.landmark ? ` · ${info.landmark}` : ''}</dd>
            {info.phone && <><dt>{t('cf.mobile')}</dt><dd>{phoneSpaced(info.phone)}{!info.verified && <span className="badge st-pending" style={{ marginLeft: 8, fontSize: 11, padding: '1px 6px' }}>{t('cf.notVerified')}</span>}</dd></>}
            {info.anonymous && <><dt>{t('cf.anonTitle')}</dt><dd>✓</dd></>}
            {info.photos > 0 && <><dt>{t('cf.photosLabel')}</dt><dd>{t('cf.photosN', { n: info.photos })}</dd></>}
          </dl>
        )}

        <div className="grid g-2 tight" style={{ gap: 10, marginTop: 18 }}>
          <button className="btn btn-outline" onClick={share}><Share2 />{t('cf.shareReceipt')}</button>
          <button className="btn btn-outline" onClick={copy}><Copy />{t('cf.copy')}</button>
        </div>

        <div className="alert info" style={{ marginTop: 18, textAlign: 'left' }}>
          <div className="ico"><Info /></div>
          <div className="small">{t('cf.keepNumber')}</div>
        </div>

        <Link className="btn btn-outline btn-block" style={{ marginTop: 18 }} to={`/complaint/status?n=${encodeURIComponent(number)}`} data-status-link><Search />{t('cs.link')}</Link>
        <Link className="btn btn-primary btn-block" style={{ marginTop: 10 }} to="/"><House />{t('cf.goHome')}</Link>
      </section>
      <p className="subtle small" style={{ marginTop: 14 }}>{t('cf.onePerBox')}</p>
    </div>
  );
}
