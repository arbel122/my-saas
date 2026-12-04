'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../utils/supabase';
import AuthShell, { MailIcon } from './AuthShell';
import { useUiT } from './SiteLangContext';

type Props = {
  initialEmail: string;
  onBack: () => void;
};

const RESEND_SECONDS = 60;

// שחזור סיסמה: שולחים למייל קישור, והוא מוביל לדף /reset-password שבו בוחרים סיסמה חדשה.
// (קישור ולא קוד, כי תבנית המייל המובנית של Supabase נעולה לעריכה בלי שרת מייל משלנו.)
export default function ForgotPassword({ initialEmail, onBack }: Props) {
  const t = useUiT();
  const [email, setEmail] = useState(initialEmail);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const send = async () => {
    setBusy(true);
    setError('');
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error && error.status === 429) throw new Error(t('נשלחו יותר מדי בקשות. נסו שוב בעוד כמה דקות.', 'Too many requests. Try again in a few minutes.'));
      // לא מגלים אם הכתובת רשומה: ההודעה זהה בכל מקרה
      setSent(true);
      setCooldown(RESEND_SECONDS);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t('לא הצלחנו לשלוח מייל. נסו שוב.', 'We could not send the e-mail. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      {!sent ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <h1>{t('שכחתם סיסמה?', 'Forgot your password?')}</h1>
          <p className="auth-sub">{t('נשלח לכתובת המייל שלכם קישור, ובו תוכלו לבחור סיסמה חדשה.', 'We will e-mail you a link where you can choose a new password.')}</p>
          {error && <div role="alert" className="ui-alert ui-alert--error">{error}</div>}
          <div className="ui-field">
            <label htmlFor="fp-email" className="ui-label">{t('כתובת אימייל', 'E-mail address')}</label>
            <input id="fp-email" type="email" required className="ui-input" placeholder="name@company.com" value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" autoComplete="email" />
          </div>
          <button type="submit" disabled={busy} className="ui-btn ui-btn--lg ui-btn--block auth-submit">
            {busy ? <span className="ui-spin" aria-hidden="true" /> : null}
            {busy ? t('שולח...', 'Sending...') : t('שלחו לי קישור', 'Send me a link')}
          </button>
        </form>
      ) : (
        <div>
          <MailIcon />
          <h1>{t('בדקו את תיבת הדואר', 'Check your inbox')}</h1>
          <p className="auth-sub">
            {t('אם הכתובת', 'If')} <span dir="ltr" style={{ fontWeight: 700 }}>{email}</span> {t('רשומה אצלנו, שלחנו אליה קישור לבחירת סיסמה חדשה. אם לא הגיע, בדקו בספאם.', 'is registered with us, we sent it a link to choose a new password. If it did not arrive, check your spam folder.')}
          </p>
          {error && <div role="alert" className="ui-alert ui-alert--error">{error}</div>}
          <button type="button" onClick={send} disabled={busy || cooldown > 0} className="ui-link">
            {cooldown > 0 ? t(`אפשר לשלוח שוב בעוד ${cooldown} שניות`, `You can send again in ${cooldown} seconds`) : t('לא הגיע? שלחו שוב', 'Did not arrive? Send again')}
          </button>
        </div>
      )}

      <p className="auth-switch">
        <button type="button" onClick={onBack} className="ui-link">{t('חזרה להתחברות', 'Back to log in')}</button>
      </p>
    </AuthShell>
  );
}
