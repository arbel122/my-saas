'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getAuthHeader } from '@/app/utils/auth-client';
import { formatApptDate, reminderUrl } from '@/app/utils/reminders';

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
const formatApiDate = (text: string) => text.replace(/^(\d{4})-(\d{2})-(\d{2})/, '$3/$2/$1');

// רשימת התורים של הלקוח המחובר, מהחשבון שלו. אפשר לסנן לפי אתר.
export default function MyAppointmentsList({ siteId, themeColor = '#2563eb' }: { siteId?: string; themeColor?: string }) {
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
        if (!res.ok) setMessage(data.error || 'שגיאה בטעינת התורים.');
      } catch {
        setItems([]);
        setMessage('שגיאה בטעינת התורים. בדקו את החיבור ונסו שוב.');
      }
    }
    load();
  }, [siteId]);

  async function cancel(item: Item) {
    if (!confirm(`לבטל את התור: ${formatApiDate(item.date)}?`)) return;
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
        setMessage(data.error || 'שגיאה בביטול התור.');
        return;
      }
      setItems((prev) => (prev ? prev.filter((i) => i.token !== item.token) : prev));
      setMessage('התור בוטל והשעה התפנתה.');
      setNotifyUrl(reminderUrl(item.contactPhone ?? '', `שלום, ביטלתי את התור שלי ב${item.businessName} (${formatApptDate(item.date)}). תודה!`));
    } catch {
      setMessage('שגיאה בביטול התור. בדקו את החיבור ונסו שוב.');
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
        <p className="font-bold text-gray-800">כדי לראות את התורים שלך צריך להתחבר.</p>
        <Link href={loginHref} className="inline-block text-white font-bold px-6 py-2.5 rounded-xl hover:opacity-90" style={{ backgroundColor: themeColor }}>
          התחברות / הרשמה
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {message && <p className="text-sm font-bold text-blue-800 bg-blue-50 rounded-xl p-3">{message}</p>}
      {notifyUrl && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-3 space-y-2">
          <p className="text-sm font-bold text-green-900">כדי שהעסק יידע מיד, אפשר לשלוח לו הודעה על הביטול:</p>
          <a href={notifyUrl} target="_blank" rel="noopener noreferrer" className="block text-center bg-[#15803d] hover:bg-[#166534] text-white font-bold py-2.5 rounded-xl">
            שלח הודעה לעסק בוואטסאפ
          </a>
        </div>
      )}

      {items === null ? (
        <p className="text-gray-400 text-sm">טוען את התורים...</p>
      ) : items.length === 0 ? (
        <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5 text-sm text-gray-600">
          <p className="font-bold text-gray-800">עדיין אין לך תורים.</p>
          <p className="mt-1">תורים שתקבע באתרים יישמרו כאן, בכל מכשיר שתתחבר ממנו.</p>
        </div>
      ) : (
        <>
          {upcoming.length > 0 ? (
            <section className="space-y-3">
              <h3 className="font-bold text-gray-900">תורים קרובים</h3>
              <ul className="space-y-3">{upcoming.map(renderItem)}</ul>
            </section>
          ) : (
            <p className="bg-gray-50 border border-gray-200 rounded-2xl p-4 text-sm text-gray-600">אין לך תורים קרובים.</p>
          )}
          {past.length > 0 && (
            <details className="group border border-gray-200 rounded-2xl">
              <summary className="cursor-pointer list-none flex justify-between items-center p-4 font-bold text-gray-700">
                <span>תורים קודמים ({past.length})</span>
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
                <p className="font-bold text-gray-900">{formatApiDate(item.date)}</p>
                {item.staffName && <p className="text-sm text-gray-500">אצל {item.staffName}</p>}
              </div>

              {item.canCancel && (
                <p className="text-sm text-gray-600">
                  הוספה ליומן:{' '}
                  <a href={`/api/calendar/${item.token}?type=google`} target="_blank" rel="noopener noreferrer" className="font-bold text-blue-700 underline underline-offset-2">Google</a>
                  {' | '}
                  <a href={`/api/calendar/${item.token}`} className="font-bold text-blue-700 underline underline-offset-2">אייפון / Outlook</a>
                </p>
              )}

              {item.canCancel ? (
                <button
                  onClick={() => cancel(item)}
                  disabled={busyToken === item.token}
                  className="w-full bg-red-50 text-red-600 font-bold py-2.5 rounded-xl hover:bg-red-100 disabled:opacity-60"
                >
                  {busyToken === item.token ? 'מבטל...' : 'בטל תור'}
                </button>
              ) : item.reviewed ? (
                <p className="text-sm font-bold text-green-700 bg-green-50 rounded-xl p-2.5 text-center">✓ תודה על הביקורת</p>
              ) : (
                <a
                  href={`/review/${item.token}`}
                  className="block text-center text-white font-bold py-2.5 rounded-xl hover:opacity-90"
                  style={{ backgroundColor: themeColor }}
                >
                  השאירו ביקורת
                </a>
              )}
            </li>
    );
  }
}
