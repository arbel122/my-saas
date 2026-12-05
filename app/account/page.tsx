'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '../utils/supabase';
import { accountTypeOf, isCustomer, isOwner, type AccountType } from '../utils/account-type';
import Logo from '../components/Logo';
import AccountTypePicker from '../components/AccountTypePicker';
import '../ui.css';
import { homeBodyFont } from '../fonts';
import { useUiT } from '../components/SiteLangContext';
import LangSwitch from '../components/LangSwitch';

// הגדרות חשבון: סוג החשבון (לקוח, בעל עסק או שניהם) ויציאה.
export default function AccountPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [saved, setSaved] = useState<AccountType | null>(null);
  const [type, setType] = useState<AccountType | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const t = useUiT();

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) {
        router.push('/login?next=/account');
        return;
      }
      const current = accountTypeOf(user);
      setEmail(user.email || '');
      setSaved(current);
      setType(current);
    });
  }, [router]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!type) return;
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const { error } = await supabase.auth.updateUser({ data: { account_type: type } });
      if (error) throw error;
      setSaved(type);
      setMessage(t('השינוי נשמר.', 'Saved.'));
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t('לא הצלחנו לשמור. נסו שוב.', 'We could not save. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  return (
    <div dir={t.dir} lang={t.lang} className={`ui green acct ${homeBodyFont.variable}`}>
      <div className="price-wrap">
        <nav className="price-top" aria-label={t('ניווט', 'Navigation')}>
          <Link href="/" aria-label={t('Opnyx, דף הבית', 'Opnyx, home')} style={{ textDecoration: 'none' }}>
            <Logo size={36} accent="var(--u-blue)" />
          </Link>
        </nav>

        <main className="acct-main">
          <h1>{t('הגדרות חשבון', 'Account settings')}</h1>
          <p className="acct-email">
            {t('מחוברים בתור', 'Logged in as')} <span dir="ltr" style={{ fontWeight: 700 }}>{email || '...'}</span>
          </p>

          {saved === null ? (
            <div className="auth-wait" role="status">
              <span className="ui-spin ui-spin--blue" aria-hidden="true" />
              {t('טוען...', 'Loading...')}
            </div>
          ) : (
            <form onSubmit={save}>
              <AccountTypePicker value={type} onChange={(v) => { setType(v); setMessage(''); }} legend={t('סוג החשבון', 'Account type')} />
              {message && <div role="status" className="ui-alert ui-alert--good">{message}</div>}
              {error && <div role="alert" className="ui-alert ui-alert--error">{error}</div>}
              <button type="submit" disabled={busy || !type || type === saved} className="ui-btn ui-btn--lg ui-btn--block">
                {busy ? <span className="ui-spin" aria-hidden="true" /> : null}
                {busy ? t('שומר...', 'Saving...') : t('שמירה', 'Save')}
              </button>
            </form>
          )}

          <div className="ui-field" style={{ marginTop: '1.5rem' }}>
            <p className="ui-label">{t('שפת הממשק', 'Language')}</p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <span>{t('עברית', 'English')}</span>
              <LangSwitch />
            </div>
          </div>

          <div className="acct-links">
            {saved && isOwner(saved) && <Link href="/dashboard" className="ui-link">{t('לדשבורד של העסק', 'Business dashboard')}</Link>}
            {saved && isCustomer(saved) && <Link href="/my-appointments" className="ui-link">{t('התורים שלי', 'My appointments')}</Link>}
            <button type="button" onClick={logout} className="ui-link">{t('התנתקות', 'Log out')}</button>
          </div>
        </main>
      </div>
    </div>
  );
}
