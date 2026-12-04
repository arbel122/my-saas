'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import Logo from '@/app/components/Logo';
import { getAuthHeader } from '@/app/utils/auth-client';
import { useUiT } from '@/app/components/SiteLangContext';

type Invite = { businessName: string; staffName: string; claimed: boolean };

// קישור ההזמנה שבעל עסק שולח למטפל: מציג את ההזמנה, דורש התחברות, ומצרף את המטפל לצוות.
export default function JoinPage() {
  const t = useUiT();
  const { token } = useParams<{ token: string }>();
  const [invite, setInvite] = useState<Invite | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/staff/invite?token=${encodeURIComponent(token)}`)
      .then(async (r) => {
        if (!r.ok) return setNotFound(true);
        setInvite(await r.json());
      })
      .catch(() => setNotFound(true));
    getAuthHeader().then((a) => setLoggedIn(!!a));
  }, [token]);

  const join = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/staff/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getAuthHeader()) },
        body: JSON.stringify({ token }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || t('שגיאה באישור ההזמנה.', 'Accepting the invite failed.'));
        return;
      }
      setJoined(true);
    } catch {
      setError(t('שגיאה באישור ההזמנה. בדקו את החיבור ונסו שוב.', 'Accepting the invite failed. Check your connection and try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div dir={t.dir} lang={t.lang} className="min-h-screen flex items-center justify-center bg-gray-50 p-4 font-sans">
      <div className="bg-white rounded-[2rem] p-8 max-w-md w-full shadow-xl border border-gray-100 text-center space-y-5">
        <div className="flex justify-center pe-3"><Logo size={36} tone="light" /></div>

        {notFound ? (
          <>
            <h1 className="text-2xl font-extrabold text-gray-900">{t('ההזמנה לא נמצאה', 'Invite not found')}</h1>
            <p className="text-gray-600">{t('ייתכן שהקישור שגוי או שבעל העסק ביטל אותו. בקשו קישור חדש.', 'The link may be wrong, or the business owner cancelled it. Ask for a new link.')}</p>
          </>
        ) : !invite ? (
          <p className="text-gray-400">{t('טוען...', 'Loading...')}</p>
        ) : joined ? (
          <>
            <div className="text-5xl">🎉</div>
            <h1 className="text-2xl font-extrabold text-gray-900">{t(`הצטרפת לצוות של ${invite.businessName}!`, `You joined the ${invite.businessName} team!`)}</h1>
            <p className="text-gray-600">{t('מעכשיו לקוחות יכולים לקבוע אצלך תורים, ואת היומן שלך תראה בדשבורד שלך.', 'From now on customers can book with you, and you will see your calendar in your dashboard.')}</p>
            <Link href="/staff" className="block bg-gray-900 text-white font-bold py-3.5 rounded-xl hover:bg-black">{t('לדשבורד שלי', 'My dashboard')}</Link>
          </>
        ) : invite.claimed ? (
          <>
            <h1 className="text-2xl font-extrabold text-gray-900">{t('ההזמנה כבר נוצלה', 'This invite was already used')}</h1>
            <p className="text-gray-600">{t('אם זו ההזמנה שלך, היכנסו לחשבון שבו אישרתם אותה.', 'If this is your invite, log in to the account you accepted it with.')}</p>
            <Link href="/staff" className="block bg-gray-900 text-white font-bold py-3.5 rounded-xl hover:bg-black">{t('לדשבורד שלי', 'My dashboard')}</Link>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-extrabold text-gray-900">{t('הוזמנת להצטרף לצוות', 'You are invited to join a team')}</h1>
            <p className="text-gray-600">
              <strong>{invite.businessName}</strong> {t('הזמינו אותך כמטפל/ת בשם', 'invited you as a staff member named')} <strong>{invite.staffName}</strong>. {t('אחרי האישור יהיה לך יומן ודשבורד משלך.', 'Once you accept, you get your own calendar and dashboard.')}
            </p>
            {loggedIn === false ? (
              <Link href={`/login?next=${encodeURIComponent(`/join/${token}`)}`} className="block bg-blue-600 text-white font-bold py-3.5 rounded-xl hover:bg-blue-700">
                {t('התחברות / הרשמה כדי להצטרף', 'Log in / Sign up to join')}
              </Link>
            ) : (
              <button onClick={join} disabled={busy || loggedIn === null} className="w-full bg-blue-600 text-white font-bold py-3.5 rounded-xl hover:bg-blue-700 disabled:opacity-60">
                {busy ? t('מצרף...', 'Joining...') : t('אשר והצטרף', 'Accept and join')}
              </button>
            )}
            {error && <p className="text-sm font-bold text-red-600 bg-red-50 rounded-xl p-3">{error}</p>}
          </>
        )}
      </div>
    </div>
  );
}
