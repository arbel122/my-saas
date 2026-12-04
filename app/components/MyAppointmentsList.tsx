'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getAuthHeader } from '@/app/utils/auth-client';
import { formatApptDate, reminderUrl } from '@/app/utils/reminders';
import { useSiteT } from './SiteLangContext';

type Item = {
  token: string;
  siteId: string;
  businessName: string;
  contactPhone?: string | null;
  staffName?: string | null;
  date: string;
  reviewed: boolean;
  canCancel: boolean;
  canReview: boolean;
};

// "2026-11-10 בשעה 11:30 (שירות)" -> "10/11/2026 בשעה 11:30 (שירות)"
// באתר באנגלית: "10/11/2026 at 11:30 (שירות)"
const formatApiDate = (text: string, lang: 'he' | 'en' = 'he') => {
  const d = text.replace(/^(\d{4})-(\d{2})-(\d{2})/, '$3/$2/$1');
  return lang === 'en' ? d.replace(' בשעה ', ' at ') : d;
};

// רשימת התורים של הלקוח המחובר, מהחשבון שלו. אפשר לסנן לפי אתר.
export default function MyAppointmentsList({ siteId, themeColor = '#2563eb', localize }: { siteId?: string; themeColor?: string; localize?: (text: string) => string }) {
  const t = useSiteT();
  // באתר עם כפתור עברית/English: גם שם השירות מוצג בשפה שהגולש בחר
  const fmt = (text: string) => formatApiDate(localize ? localize(text) : text, t.lang);
  const [items, setItems] = useState<Item[] | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [busyToken, setBusyToken] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  // אחרי ביטול: קישור מוכן לשליחת הודעה לעסק בוואטסאפ
  const [notifyUrl, setNotifyUrl] = useState('');

  useEffect(() => {
    async function load() {
      const auth = await getAuthHeader();
      if (!auth) {
        setNeedsLogin(true);
        return;
      }
      try {
        const res = await fetch(`/api/my-appointments${siteId ? `?siteId=${encodeURIComponent(siteId)}` : ''}`, { headers: auth });
        if (res.status === 401) {
          setNeedsLogin(true);
          return;
        }
        const data = await res.json().catch(() => ({}));
        setItems(res.ok ? data.appointments ?? [] : []);
        if (!res.ok) setMessage(t(data.error || 'שגיאה בטעינת התורים.', 'Could not load your appointments.'));
      } catch {
        setItems([]);
        setMessage(t('שגיאה בטעינת התורים. בדקו את החיבור ונסו שוב.', 'Could not load your appointments. Check your connection and try again.'));
      }
    }
    load();
    // t משתנה רק כשהשפה משתנה
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteId]);

  async function cancel(item: Item) {
    if (!confirm(t(`לבטל את התור: ${fmt(item.date)}?`, `Cancel the appointment: ${fmt(item.date)}?`))) return;
    setBusyToken(item.token);
    setMessage('');
    setNotifyUrl('');
    try {
      const res = await fetch(`/api/appointments/${encodeURIComponent(item.token)}`, {
        method: 'DELETE',
        headers: { ...(await getAuthHeader()) },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage(t(data.error || 'שגיאה בביטול התור.', 'Could not cancel the appointment.'));
        return;
      }
      setItems((prev) => (prev ? prev.filter((i) => i.token !== item.token) : prev));
      setMessage(t('התור בוטל והשעה התפנתה.', 'The appointment was cancelled.'));
      setNotifyUrl(reminderUrl(item.contactPhone ?? '', t(`שלום, ביטלתי את התור שלי ב${item.businessName} (${formatApptDate(item.date)}). תודה!`, `Hello, I cancelled my appointment at ${item.businessName} (${fmt(item.date)}). Thank you!`)));
    } catch {
      setMessage(t('שגיאה בביטול התור. בדקו את החיבור ונסו שוב.', 'Could not cancel the appointment. Check your connection and try again.'));
    } finally {
      setBusyToken(null);
    }
  }

  // קרובים: הקרוב ביותר ראשון. קודמים: האחרון שהיה ראשון (כך הם מגיעים מהשרת).
  const upcoming = (items ?? []).filter((i) => i.canCancel).reverse();
  const past = (items ?? []).filter((i) => !i.canCancel);

  const loginHref =`/login?next=${encodeURIComponent(typeof window !== 'undefined' ? window.location.pathname : '/my-appointments')}`;

  if (needsLogin) {
    return (
      <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5 text-sm text-gray-600 space-y-3 text-center">
        <p className="font-bold text-gray-800">{t('כדי לראות את התורים שלך צריך להתחבר.', 'Please sign in to see your appointments.')}</p>
        <Link href={loginHref} className="inline-block text-white font-bold px-6 py-2.5 rounded-xl hover:opacity-90" style={{ backgroundColor: themeColor }}>
          {t('התחברות / הרשמה', 'Sign in / Sign up')}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {message && <p className="text-sm font-bold text-blue-800 bg-blue-50 rounded-xl p-3">{message}</p>}
      {notifyUrl && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-3 space-y-2">
          <p className="text-sm font-bold text-green-900">{t('כדי שהעסק יידע מיד, אפשר לשלוח לו הודעה על הביטול:', 'To let the business know right away, you can send it a message about the cancellation:')}</p>
          <a href={notifyUrl} target="_blank" rel="noopener noreferrer" className="block text-center bg-[#15803d] hover:bg-[#166534] text-white font-bold py-2.5 rounded-xl">
            {t('שלח הודעה לעסק בוואטסאפ', 'Message the business on WhatsApp')}
          </a>
        </div>
      )}

      {items === null ? (
        <p className="text-gray-400 text-sm">{t('טוען את התורים...', 'Loading your appointments...')}</p>
      ) : items.length === 0 ? (
        <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5 text-sm text-gray-600">
          <p className="font-bold text-gray-800">{t('עדיין אין לך תורים.', 'You have no appointments yet.')}</p>
          <p className="mt-1">{t('תורים שתקבע באתרים יישמרו כאן, בכל מכשיר שתתחבר ממנו.', 'Appointments you book will be saved here, on any device you sign in on.')}</p>
        </div>
      ) : (
        <>
          {upcoming.length > 0 ? (
            <section className="space-y-3">
              <h3 className="font-bold text-gray-900">{t('תורים קרובים', 'Upcoming')}</h3>
              <ul className="space-y-3">{upcoming.map(renderItem)}</ul>
            </section>
          ) : (
            <p className="bg-gray-50 border border-gray-200 rounded-2xl p-4 text-sm text-gray-600">{t('אין לך תורים קרובים.', 'You have no upcoming appointments.')}</p>
          )}
          {past.length > 0 && (
            <details className="group border border-gray-200 rounded-2xl">
              <summary className="cursor-pointer list-none flex justify-between items-center p-4 font-bold text-gray-700">
                <span>{t('תורים קודמים', 'Past appointments')} ({past.length})</span>
                <span className="text-gray-400 transition-transform group-open:rotate-180" aria-hidden>▾</span>
              </summary>
              <ul className="space-y-3 px-4 pb-4">{past.map(renderItem)}</ul>
            </details>
          )}
        </>
      )}
    </div>
  );

  function renderItem(item: Item) {
    return (
            <li key={item.token} className="border border-gray-200 rounded-2xl p-4 space-y-3">
              <div>
                {!siteId && <p className="text-sm text-gray-500">{item.businessName}</p>}
                <p className="font-bold text-gray-900">{fmt(item.date)}</p>
                {item.staffName && <p className="text-sm text-gray-500">{t('אצל', 'With')} {item.staffName}</p>}
              </div>

              {item.canCancel && (
                <p className="text-sm text-gray-600">
                  {t('הוספה ליומן:', 'Add to calendar:')}{' '}
                  <a href={`/api/calendar/${item.token}?type=google`} target="_blank" rel="noopener noreferrer" className="font-bold text-blue-700 underline underline-offset-2">Google</a>
                  {' | '}
                  <a href={`/api/calendar/${item.token}`} className="font-bold text-blue-700 underline underline-offset-2">{t('אייפון / Outlook', 'iPhone / Outlook')}</a>
                </p>
              )}

              {item.canCancel ? (
                <button
                  onClick={() => cancel(item)}
                  disabled={busyToken === item.token}
                  className="w-full bg-red-50 text-red-600 font-bold py-2.5 rounded-xl hover:bg-red-100 disabled:opacity-60"
                >
                  {busyToken === item.token ? t('מבטל...', 'Cancelling...') : t('בטל תור', 'Cancel appointment')}
                </button>
              ) : item.reviewed ? (
                <p className="text-sm font-bold text-green-700 bg-green-50 rounded-xl p-2.5 text-center">✓ {t('תודה על הביקורת', 'Thanks for your review')}</p>
              ) : (
                <a
                  href={`/review/${item.token}${t.lang === 'en' ? '?lang=en' : ''}`}
                  className="block text-center text-white font-bold py-2.5 rounded-xl hover:opacity-90"
                  style={{ backgroundColor: themeColor }}
                >
                  {t('השאירו ביקורת', 'Leave a review')}
                </a>
              )}
            </li>
    );
  }
}
