'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '../utils/supabase';
import { accountTypeOf, isCustomer, isOwner, type AccountType } from '../utils/account-type';
import Logo from '../components/Logo';
import AccountTypePicker from '../components/AccountTypePicker';
import '../ui.css';

// הגדרות חשבון: סוג החשבון (לקוח, בעל עסק או שניהם) ויציאה.
export default function AccountPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [saved, setSaved] = useState<AccountType | null>(null);
  const [type, setType] = useState<AccountType | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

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
      setMessage('השינוי נשמר.');
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'לא הצלחנו לשמור. נסו שוב.');
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  return (
    <div dir="rtl" className="ui acct">
      <div className="price-wrap">
        <nav className="price-top" aria-label="ניווט">
          <Link href="/" aria-label="Opnyx, דף הבית" style={{ textDecoration: 'none' }}>
            <Logo size={36} />
          </Link>
        </nav>

        <main className="acct-main">
          <h1>הגדרות חשבון</h1>
          <p className="acct-email">
            מחוברים בתור <span dir="ltr" style={{ fontWeight: 700 }}>{email || '...'}</span>
          </p>

          {saved === null ? (
            <div className="auth-wait" role="status">
              <span className="ui-spin ui-spin--blue" aria-hidden="true" />
              טוען...
            </div>
          ) : (
            <form onSubmit={save}>
              <AccountTypePicker value={type} onChange={(v) => { setType(v); setMessage(''); }} legend="סוג החשבון" />
              {message && <div role="status" className="ui-alert ui-alert--good">{message}</div>}
              {error && <div role="alert" className="ui-alert ui-alert--error">{error}</div>}
              <button type="submit" disabled={busy || !type || type === saved} className="ui-btn ui-btn--lg ui-btn--block">
                {busy ? <span className="ui-spin" aria-hidden="true" /> : null}
                {busy ? 'שומר...' : 'שמירה'}
              </button>
            </form>
          )}

          <div className="acct-links">
            {saved && isOwner(saved) && <Link href="/dashboard" className="ui-link">לדשבורד של העסק</Link>}
            {saved && isCustomer(saved) && <Link href="/my-appointments" className="ui-link">התורים שלי</Link>}
            <button type="button" onClick={logout} className="ui-link">התנתקות</button>
          </div>
        </main>
      </div>
    </div>
  );
}
