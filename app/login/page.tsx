'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../utils/supabase';
import { useRouter } from 'next/navigation';
import AuthShell, { MailIcon } from '../components/AuthShell';
import PasswordField from '../components/PasswordField';
import ForgotPassword from '../components/ForgotPassword';
import AccountTypePicker from '../components/AccountTypePicker';
import { passwordProblem, passwordRuleText } from '../utils/password';
import { useUiT } from '../components/SiteLangContext';
import { accountTypeOf, homeFor, type AccountType } from '../utils/account-type';

export default function LoginPage() {
  const t = useUiT();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState<{ email: string; password: string } | null>(null);
  const [forgot, setForgot] = useState(false);
  const [accountType, setAccountType] = useState<AccountType | null>(null);
  const router = useRouter();

  // חזרה לדף שממנו הגיעו (רק נתיב פנימי באתר, למניעת הפניה לאתר זר).
  // בלי כתובת כזו: לקוח מגיע ל"התורים שלי", ובעל עסק לדשבורד.
  const goNext = (user?: { user_metadata?: Record<string, unknown> | null } | null) => {
    const next = new URLSearchParams(window.location.search).get('next');
    router.push(next && next.startsWith('/') && !next.startsWith('//') ? next : homeFor(accountTypeOf(user)));
  };

  // אחרי הרשמה: מחכים לאימות המייל, גם אם הקישור נפתח בדפדפן או במשתמש אחר, ואז מתחברים לבד
  useEffect(() => {
    if (!pending) return;
    let done = false;
    let last = 0;
    const started = Date.now();
    const check = async () => {
      if (done || Date.now() - last < 4000) return;
      last = Date.now();
      const { data, error } = await supabase.auth.signInWithPassword(pending);
      if (!error) {
        done = true;
        goNext(data.user);
      } else if (Date.now() - started > 15 * 60 * 1000) {
        done = true;
        setPending(null);
        setIsLogin(true);
        setNotice(t('עבר זמן רב. אם אימתם את המייל, התחברו כאן.', 'It has been a while. If you verified your e-mail, log in here.'));
      }
    };
    const timer = setInterval(check, 15000);
    const onFocus = () => document.visibilityState === 'visible' && check();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      done = true;
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);

  // קישור "צור חשבון" מדף הבית פותח ישר את מצב ההרשמה
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'signup') setIsLogin(false);
    // מי שהגיע כדי לקבוע תור באתר של עסק (או לראות את התורים שלו) הוא כנראה לקוח: מסמנים לו מראש, והוא יכול לשנות
    const next = params.get('next') || '';
    if (/^\/(b|site|demo|my-appointments)(\/|$)/.test(next)) setAccountType('customer');
    if (params.get('confirmed') === '1') {
      // חזרה מקישור האימות במייל: אם נפתחה התחברות מהקישור נכנסים ישר, אחרת מבקשים להתחבר
      supabase.auth.getSession().then(({ data }) => {
        if (data.session) router.push(homeFor(accountTypeOf(data.session.user)));
        else setNotice(t('האימייל אומת בהצלחה. עכשיו אפשר להתחבר.', 'Your e-mail is verified. You can log in now.'));
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (isLogin) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;

        goNext(data.user);
      } else {
        if (!accountType) throw new Error(t('נא לבחור אם אתם לקוחות, בעלי עסק או שניהם.', 'Please choose whether you are a customer, a business owner or both.'));
        const problem = passwordProblem(password, t.lang);
        if (problem) throw new Error(problem);

        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/login?confirmed=1`,
            data: { account_type: accountType },
          },
        });
        if (error) throw error;

        setPending({ email, password });
      }
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t('אירעה שגיאה. אנא נסה שוב.', 'Something went wrong. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  if (forgot) {
    return (
      <ForgotPassword initialEmail={email} onBack={() => setForgot(false)} />
    );
  }

  if (pending) {
    return (
      <AuthShell>
        <MailIcon />
        <h1>{t('שלחנו לכם מייל לאימות', 'We sent you a verification e-mail')}</h1>
        <p className="auth-sub">
          {t('שלחנו קישור אל', 'We sent a link to')} <span dir="ltr" style={{ fontWeight: 700 }}>{pending.email}</span>. {t('פתחו אותו ולחצו על הקישור, באותו דפדפן או בכל מקום אחר. אם לא הגיע, בדקו בספאם.', 'Open it and click the link, in this browser or anywhere else. If it did not arrive, check your spam folder.')}
        </p>
        <p className="ui-hint">{t('העמוד הזה ימשיך אוטומטית ברגע שהמייל יאומת, אין צורך לחזור ולהתחבר.', 'This page will continue on its own once the e-mail is verified. No need to come back and log in.')}</p>
        <div className="auth-wait" role="status">
          <span className="ui-spin ui-spin--blue" aria-hidden="true" />
          {t('ממתינים לאימות...', 'Waiting for verification...')}
        </div>
        <p className="auth-switch">
          <button type="button" onClick={() => { setPending(null); setIsLogin(true); }} className="ui-link">
            {t('חזרה להתחברות', 'Back to log in')}
          </button>
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <h1>{isLogin ? t('ברוכים השבים', 'Welcome back') : t('פותחים חשבון חינם', 'Create a free account')}</h1>
      <p className="auth-sub">
        {isLogin ? t('התחברו כדי לנהל את האתר, התורים והביקורות.', 'Log in to manage your site, bookings and reviews.') : t('בחרו מי אתם, ואפשר לשנות את זה אחר כך בהגדרות החשבון.', 'Choose who you are. You can change it later in your account settings.')}
      </p>

      {notice && <div role="status" className="ui-alert ui-alert--good">{notice}</div>}
      {error && <div role="alert" className="ui-alert ui-alert--error">{error}</div>}

      <form onSubmit={handleAuth}>
        {!isLogin && <AccountTypePicker value={accountType} onChange={setAccountType} />}

        <div className="ui-field">
          <label htmlFor="login-email" className="ui-label">{t('כתובת אימייל', 'E-mail address')}</label>
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            className="ui-input"
            placeholder="name@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            dir="ltr"
          />
        </div>

        <PasswordField
          label={t('סיסמה', 'Password')}
          value={password}
          onChange={setPassword}
          autoComplete={isLogin ? 'current-password' : 'new-password'}
          hint={isLogin ? undefined : passwordRuleText(t.lang)}
        />
        {isLogin && (
          <div className="auth-aux">
            <button type="button" onClick={() => { setError(''); setForgot(true); }} className="ui-link">
              {t('שכחתי סיסמה', 'Forgot password')}
            </button>
          </div>
        )}

        <button type="submit" disabled={loading} className="ui-btn ui-btn--lg ui-btn--block auth-submit">
          {loading ? <span className="ui-spin" aria-hidden="true" /> : null}
          {isLogin ? t('היכנס לחשבון', 'Log in') : t('צור חשבון חדש', 'Create account')}
        </button>
      </form>

      <p className="auth-switch">
        {isLogin ? t('עדיין אין לך חשבון?', 'No account yet?') : t('כבר יש לך חשבון?', 'Already have an account?')}
        <button
          type="button"
          onClick={() => {
            setIsLogin(!isLogin);
            setError('');
          }}
          className="ui-link"
        >
          {isLogin ? t('הרשם עכשיו', 'Sign up now') : t('התחבר כאן', 'Log in here')}
        </button>
      </p>
    </AuthShell>
  );
}
