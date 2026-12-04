'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '../utils/supabase';
import { passwordProblem, passwordRuleText } from '../utils/password';
import { useUiT } from '../components/SiteLangContext';
import { accountTypeOf, homeFor } from '../utils/account-type';
import AuthShell from '../components/AuthShell';
import PasswordField from '../components/PasswordField';

type State = 'checking' | 'ready' | 'invalid';

// הדף שאליו מוביל הקישור מהמייל "שכחתי סיסמה": בוחרים סיסמה חדשה ונכנסים לחשבון.
export default function ResetPasswordPage() {
  const t = useUiT();
  const router = useRouter();
  const [state, setState] = useState<State>('checking');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // קישור שפג תוקפו או שכבר נוצל חוזר עם שגיאה בכתובת
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    if (hash.get('error') || hash.get('error_code')) {
      setState('invalid');
      return;
    }

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session)) setState('ready');
    });
    // אם האירוע כבר עבר לפני שהדף נרשם אליו, בודקים אם יש חיבור פעיל
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setState('ready');
    });
    const timer = setTimeout(() => setState((s) => (s === 'checking' ? 'invalid' : s)), 6000);

    return () => {
      listener.subscription.unsubscribe();
      clearTimeout(timer);
    };
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const problem = passwordProblem(password, t.lang);
    if (problem) return setError(problem);
    if (password !== confirm) return setError(t('שתי הסיסמאות לא זהות.', 'The two passwords do not match.'));

    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      const { data: { user } } = await supabase.auth.getUser();
      router.push(homeFor(accountTypeOf(user)));
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t('לא הצלחנו להחליף את הסיסמה. נסו שוב.', 'We could not change the password. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      {state === 'checking' && (
        <div>
          <h1>{t('בודקים את הקישור', 'Checking the link')}</h1>
          <div className="auth-wait" role="status">
            <span className="ui-spin ui-spin--blue" aria-hidden="true" />
            {t('רגע אחד...', 'One moment...')}
          </div>
        </div>
      )}

      {state === 'invalid' && (
        <div>
          <h1>{t('הקישור לא תקף', 'This link is not valid')}</h1>
          <p className="auth-sub">{t('ייתכן שהוא פג תוקף או שכבר נעשה בו שימוש. אפשר לבקש קישור חדש.', 'It may have expired or already been used. You can ask for a new link.')}</p>
          <Link href="/login" className="ui-btn ui-btn--lg ui-btn--block">
            {t('חזרה להתחברות', 'Back to log in')}
          </Link>
        </div>
      )}

      {state === 'ready' && (
        <form onSubmit={save}>
          <h1>{t('בחרו סיסמה חדשה', 'Choose a new password')}</h1>
          <p className="auth-sub">{t('אחרי השמירה תיכנסו לחשבון.', 'After saving, you will be logged in.')}</p>
          {error && <div role="alert" className="ui-alert ui-alert--error">{error}</div>}
          <PasswordField label={t('סיסמה חדשה', 'New password')} value={password} onChange={setPassword} autoComplete="new-password" hint={passwordRuleText(t.lang)} />
          <PasswordField label={t('אימות סיסמה', 'Confirm password')} value={confirm} onChange={setConfirm} autoComplete="new-password" />
          <button type="submit" disabled={busy} className="ui-btn ui-btn--lg ui-btn--block auth-submit">
            {busy ? <span className="ui-spin" aria-hidden="true" /> : null}
            {busy ? t('שומר...', 'Saving...') : t('החלפת סיסמה', 'Change password')}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
