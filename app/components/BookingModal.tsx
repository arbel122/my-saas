'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { israelNow } from '@/app/utils/schedule';
import { getAuthHeader } from '@/app/utils/auth-client';
import { getVisitSource } from '@/app/utils/source';
import { useSiteT } from './SiteLangContext';

// bookingName: השם המקורי של השירות, כשהאתר מוצג בשפה השנייה (אותו שולחים לשרת)
type Service = { name: string; bookingName?: string; duration?: string; price?: string };

type Props = {
  siteId: string;
  businessName?: string;
  services: Service[];
  themeColor?: string;
  title?: string;
  text?: string;
  contactPhone?: string;
  initialService?: string;
  // true כשבעל העסק בודק מתוך העורך: מוסיף הסברים שרלוונטיים רק לו
  preview?: boolean;
  onClose: () => void;
};

function whatsappNumber(phone?: string) {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.startsWith('0') ? `972${digits.slice(1)}` : digits;
}

function formatDate(date: string) {
  const [y, m, d] = date.split('-');
  return `${d}/${m}/${y}`;
}

export default function BookingModal({
  siteId,
  businessName,
  services,
  themeColor = '#2563eb',
  title,
  text,
  contactPhone,
  initialService = '',
  preview = false,
  onClose,
}: Props) {
  const t = useSiteT();
  // הודעות השגיאה מהשרת בעברית: באתר באנגלית מציגים במקומן הודעה כללית באנגלית
  const errText = (serverError: string | undefined, he: string, en: string) => t(serverError || he, en);
  const [service, setService] = useState(initialService);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [slots, setSlots] = useState<string[] | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [booked, setBooked] = useState<{ token: string; service: string; date: string; time: string; name: string; phone: string; staffName: string | null; emailConfirmation: boolean } | null>(null);
  // צוות: מטפלים שהצטרפו, ומי שנבחר (any = ללא העדפה)
  const [staff, setStaff] = useState<Array<{ id: string; name: string; services: string[] }>>([]);
  const [staffId, setStaffId] = useState('any');
  useEffect(() => {
    fetch(`/api/sites/${encodeURIComponent(siteId)}/staff`)
      .then((r) => r.json())
      .then((d) => setStaff(Array.isArray(d.staff) ? d.staff : []))
      .catch(() => {});
  }, [siteId]);
  // הבחירה "אצל מי?" מוצגת תמיד כשיש צוות: אחרי בחירת שירות רק מי שעושה אותו, ולפני כן כל הצוות.
  // מי שבוחר קודם מטפל רואה ברשימת השירותים רק את השירותים שלו.
  const pickableStaff = service ? staff.filter((m) => m.services.includes(service)) : staff;
  const pickedMember = staff.find((m) => m.id === staffId);
  const shownServices = pickedMember ? services.filter((s) => pickedMember.services.includes(s.bookingName ?? s.name)) : services;
  const pickStaff = (id: string) => {
    setStaffId(id);
    const member = staff.find((m) => m.id === id);
    // השירות שנבחר לא נעשה אצל המטפל הזה: מנקים אותו כדי לבחור שירות שלו
    const keepService = !member || member.services.includes(service) ? service : '';
    if (keepService !== service) setService('');
    loadSlots(keepService, date, id);
  };

  // מקש Esc סוגר את החלון (חוץ מבזמן שליחה, כדי שהתור לא ייקבע "מאחורי הגב")
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, isSubmitting]);

  const today = israelNow().date;

  // קביעת תור דורשת חשבון לקוח: כך התור נשמר ב"התורים שלי" בכל מכשיר
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  useEffect(() => {
    getAuthHeader().then((auth) => setLoggedIn(!!auth));
  }, []);
  const loginHref = `/login?next=${encodeURIComponent(typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/')}`;

  async function loadSlots(nextService: string, nextDate: string, nextStaff: string = staffId) {
    setTime('');
    setSlots(null);
    setError('');
    if (!nextService || !nextDate) return;

    setLoadingSlots(true);
    try {
      const res = await fetch(
        `/api/availability?siteId=${encodeURIComponent(siteId)}&date=${nextDate}&service=${encodeURIComponent(nextService)}&staffId=${encodeURIComponent(nextStaff)}&lang=${t.lang}`
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(errText(data.error, 'שגיאה בטעינת השעות', 'Could not load the available times.'));
        setSlots([]);
      } else {
        setSlots(data.slots);
      }
    } catch {
      setError(t('שגיאה בטעינת השעות. בדקו את החיבור ונסו שוב.', 'Could not load the available times. Check your connection and try again.'));
      setSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  }

  async function submit() {
    setError('');
    if (!service || !date || !time || !name.trim() || !phone.trim()) {
      setError(t('אנא מלאו את כל השדות ובחרו שעה.', 'Please fill in all the fields and choose a time.'));
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/appointments?lang=${t.lang}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getAuthHeader()) },
        body: JSON.stringify({ siteId, service, date, time, customerName: name, customerPhone: phone, staffId, source: getVisitSource(), language: t.lang }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 401) {
        setLoggedIn(false);
        return;
      }
      if (!res.ok) {
        setError(res.status === 409 ? t(data.error || 'השעה נתפסה. בחרו שעה אחרת.', 'That time was just taken. Please choose another time.') : errText(data.error, 'שגיאה בקביעת התור. נסו שוב.', 'Could not book the appointment. Please try again.'));
        // השעה אולי נתפסה בינתיים: מרעננים את הרשימה
        if (res.status === 409) await loadSlots(service, date);
        return;
      }
      const shownService = services.find((s) => (s.bookingName ?? s.name) === service)?.name ?? service;
      setBooked({ token: data.token, service: shownService, date, time, name: name.trim(), phone: phone.trim(), staffName: data.staffName ?? null, emailConfirmation: data.emailConfirmation === true });
    } catch {
      setError(t('שגיאה בקביעת התור. בדקו את החיבור ונסו שוב.', 'Could not book the appointment. Check your connection and try again.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  const waNumber = whatsappNumber(contactPhone);
  const waText = booked
    ? t(
        `שלום${businessName ? ` ${businessName}` : ''}, קבעתי תור באתר:\n${booked.service}\nבתאריך ${formatDate(booked.date)} בשעה ${booked.time}\nשם: ${booked.name}\nטלפון: ${booked.phone}`,
        `Hello${businessName ? ` ${businessName}` : ''}, I booked an appointment on your website:\n${booked.service}\non ${formatDate(booked.date)} at ${booked.time}\nName: ${booked.name}\nPhone: ${booked.phone}`
      )
    : '';

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 md:p-6" dir={t.dir}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm cursor-pointer" onClick={onClose}></div>
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl max-h-[95vh] overflow-y-auto relative z-10 p-6 md:p-8">
        <button onClick={onClose} aria-label={t('סגור', 'Close')} className="absolute top-4 end-4 bg-gray-100 text-gray-600 hover:bg-gray-200 w-10 h-10 rounded-full text-xl">×</button>

        {loggedIn === false && !booked ? (
          <div className="py-10 text-center space-y-4 max-w-md mx-auto">
            <h2 className="text-2xl font-black text-gray-900">{t('כדי לקבוע תור צריך להתחבר', 'Please sign in to book')}</h2>
            <p className="text-gray-600">
              {t('התחברו (או הירשמו בחינם), ואז כל התורים שלכם יישמרו ב"התורים שלי", בכל מכשיר, עם אפשרות לבטל ולכתוב ביקורת.', 'Sign in (or sign up for free), and all your appointments will be saved in "My appointments" on any device, where you can cancel and leave a review.')}
            </p>
            <Link href={loginHref} className="inline-block text-white font-bold px-8 py-3 rounded-xl hover:opacity-90" style={{ backgroundColor: themeColor }}>
              {t('התחברות / הרשמה', 'Sign in / Sign up')}
            </Link>
          </div>
        ) : booked ? (
          <div className="py-6 text-center space-y-5 max-w-lg mx-auto">
            <h2 className="text-3xl font-black text-emerald-900">{t('התור נשמר!', 'You are booked!')}</h2>
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-emerald-900 font-bold">
              {booked.service}{booked.staffName ? t(` אצל ${booked.staffName}`, ` with ${booked.staffName}`) : ''}<br />
              {formatDate(booked.date)} {t('בשעה', 'at')} {booked.time}
            </div>

            {/* תזכורות: מייל יום לפני, והוספה ליומן בטלפון להתראה שעה לפני */}
            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 space-y-3 text-start">
              <p className="font-extrabold text-blue-950">{t('כדי שלא תשכחו את התור', 'So you do not forget your appointment')}</p>
              {booked.emailConfirmation && (
                <p className="text-sm text-blue-900">
                  <strong>{t('תזכורת במייל:', 'E-mail reminder:')}</strong> {t('אישור נשלח עכשיו למייל שלכם, ותזכורת תישלח בבוקר של יום לפני התור. לא מוצאים? בדקו בתיקיית הספאם.', 'A confirmation was just sent to your e-mail, and a reminder will be sent on the morning of the day before. Cannot find it? Check your spam folder.')}
                </p>
              )}
              <p className="text-sm text-blue-900">
                <strong>{t('הוספה ליומן:', 'Add to calendar:')}</strong> {t('לחצו על אחד הכפתורים, והטלפון יזכיר לכם שעה לפני התור.', 'Tap one of the buttons and your phone will remind you an hour before.')}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <a href={`/api/calendar/${booked.token}?type=google`} target="_blank" rel="noopener noreferrer" className="bg-white border-2 border-blue-200 hover:border-blue-400 text-gray-800 font-bold text-sm px-4 py-2.5 rounded-xl">
                  {t('הוספה ל-Google Calendar', 'Add to Google Calendar')}
                </a>
                <a href={`/api/calendar/${booked.token}`} className="bg-white border-2 border-blue-200 hover:border-blue-400 text-gray-800 font-bold text-sm px-4 py-2.5 rounded-xl">
                  {t('הוספה ליומן (אייפון / Outlook)', 'Add to calendar (iPhone / Outlook)')}
                </a>
              </div>
            </div>

            {waNumber ? (
              <div className="bg-green-50 border-2 border-green-300 rounded-2xl p-5 space-y-3">
                <p className="font-extrabold text-green-900 text-lg">{t('שלב אחרון: שלחו הודעה לעסק', 'Last step: message the business')}</p>
                <p className="text-sm text-green-800">{t('כדי שהעסק יידע שהגעתם, לחצו על אחד הכפתורים ושלחו את ההודעה המוכנה.', 'So the business knows about your booking, tap one of the buttons and send the ready-made message.')}</p>
                <a
                  href={`https://wa.me/${waNumber}?text=${encodeURIComponent(waText)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block bg-[#15803d] hover:bg-[#166534] text-white font-extrabold text-lg py-4 rounded-xl shadow-lg transition-all"
                >
                  {t('שלח הודעה בוואטסאפ', 'Send on WhatsApp')}
                </a>
                <a
                  href={`sms:+${waNumber}?&body=${encodeURIComponent(waText)}`}
                  className="block bg-white hover:bg-gray-50 text-gray-800 border-2 border-gray-300 font-bold py-3 rounded-xl transition-all"
                >
                  {t('או שלח SMS', 'Or send an SMS')}
                </a>
              </div>
            ) : preview ? (
              <p className="text-sm font-bold text-orange-700 bg-orange-50 border border-orange-200 rounded-xl p-3">
                לא הגדרתם מספר טלפון לעסק, ולכן הלקוחות לא יראו כאן שלב של שליחת הודעה. הגדירו אותו בתחתית העורך, בשדה &quot;הגדרת וואטסאפ לעסק&quot;.
              </p>
            ) : (
              <p className="text-sm text-gray-600">{t('העסק יראה את התור שלכם ביומן שלו.', 'The business will see your appointment in its calendar.')}</p>
            )}
            {preview && (
              <p className="text-xs text-gray-500">זה תור אמיתי לבדיקה: הוא נשמר ויופיע ביומן בדשבורד. אפשר לבטל אותו ב&quot;התורים שלי&quot;.</p>
            )}

            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 text-sm text-gray-600 space-y-2 text-start">
              <p className="font-bold text-gray-800">{t('צריכים לבטל? ורוצים לכתוב ביקורת אחרי התור?', 'Need to cancel? Want to leave a review afterwards?')}</p>
              {t.lang === 'en' ? (
                <p>Your appointment is saved in your account. You will find it under <strong>&quot;My appointments&quot;</strong> at the top of this site, from any device you sign in on: cancel until it starts, and review it after it took place.</p>
              ) : (
                <p>התור נשמר בחשבון שלכם. תמצאו אותו ב<strong>&quot;התורים שלי&quot;</strong> בראש האתר ובעמוד <Link href="/my-appointments" className="text-blue-600 underline">התורים שלי</Link>, מכל מכשיר שתתחברו ממנו: ביטול עד שהתור מתחיל, וביקורת אחרי שהוא התקיים.</p>
              )}
            </div>
            <div>
              <button onClick={onClose} className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold px-6 py-2.5 rounded-full text-sm transition-colors">{t('סגור', 'Close')}</button>
            </div>
          </div>
        ) : (
          <>
            <div className="text-center pt-4 pb-6 border-b border-gray-100">
              <h2 className="text-3xl font-bold text-gray-800">{title || t('קביעת תור אונליין', 'Book an appointment')}</h2>
              {text && <p className="text-gray-500 mt-2">{text}</p>}
            </div>

            <div className="grid md:grid-cols-2 gap-6 pt-6">
              <div className="space-y-5">
                {pickableStaff.length > 0 && (
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">{t('אצל מי?', 'With whom?')}</label>
                    <div className="flex flex-wrap gap-2">
                      {[{ id: 'any', name: t('ללא העדפה', 'No preference') }, ...pickableStaff].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          aria-pressed={staffId === m.id}
                          onClick={() => pickStaff(m.id)}
                          className={`px-4 py-2 rounded-full text-sm font-bold border-2 transition-all ${staffId === m.id ? 'text-white border-transparent' : 'bg-white text-gray-700 border-gray-200 hover:border-gray-400'}`}
                          style={staffId === m.id ? { backgroundColor: themeColor } : undefined}
                        >
                          {m.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">{t('שירות', 'Service')}</label>
                  <select
                    className="w-full p-4 rounded-xl border-2 bg-gray-50"
                    value={service}
                    onChange={(e) => {
                      const next = e.target.value;
                      // המטפל שנבחר נשאר אם הוא עושה את השירות, אחרת חוזרים ל"ללא העדפה"
                      const nextStaff = pickedMember && pickedMember.services.includes(next) ? staffId : 'any';
                      setService(next);
                      setStaffId(nextStaff);
                      loadSlots(next, date, nextStaff);
                    }}
                  >
                    <option value="" disabled>{t('בחרו שירות...', 'Choose a service...')}</option>
                    {shownServices.map((s, i) => (
                      <option key={i} value={s.bookingName ?? s.name}>{s.name} ({s.duration || t('60 דקות', '60 minutes')})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">{t('תאריך', 'Date')}</label>
                  <input
                    type="date"
                    min={today}
                    value={date}
                    onChange={(e) => { setDate(e.target.value); loadSlots(service, e.target.value); }}
                    className="w-full p-4 rounded-xl border-2 bg-gray-50"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">{t('שעה פנויה', 'Available time')}</label>
                  {!service || !date ? (
                    <p className="text-sm text-gray-400">{t('בחרו שירות ותאריך כדי לראות שעות פנויות.', 'Choose a service and a date to see available times.')}</p>
                  ) : loadingSlots ? (
                    <p className="text-sm text-gray-400">{t('טוען שעות פנויות...', 'Loading available times...')}</p>
                  ) : slots && slots.length === 0 ? (
                    <p className="text-sm font-bold text-orange-600 bg-orange-50 rounded-xl p-3">{t('אין שעות פנויות בתאריך הזה. נסו תאריך אחר.', 'No available times on this date. Please try another date.')}</p>
                  ) : (
                    <div className="grid grid-cols-4 gap-2">
                      {(slots ?? []).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setTime(s)}
                          className={`py-2 rounded-lg text-sm font-bold border-2 transition-all ${time === s ? 'text-white border-transparent' : 'bg-white text-gray-700 border-gray-200 hover:border-gray-400'}`}
                          style={time === s ? { backgroundColor: themeColor } : undefined}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-4 bg-gray-50/70 rounded-2xl p-5">
                <input type="text" placeholder={t('שם מלא', 'Full name')} value={name} onChange={(e) => setName(e.target.value)} className="w-full p-4 rounded-xl border bg-white" />
                <input type="tel" placeholder={t('מספר נייד', 'Mobile number')} value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full p-4 rounded-xl border bg-white text-start" dir={t.dir} />
                {error && <p className="text-sm font-bold text-red-600 bg-red-50 rounded-xl p-3">{error}</p>}
                <button
                  disabled={isSubmitting}
                  onClick={submit}
                  className="w-full py-4 rounded-xl font-bold text-white disabled:opacity-60"
                  style={{ backgroundColor: themeColor }}
                >
                  {isSubmitting ? t('שומר תור...', 'Booking...') : t('שריין לי את התור', 'Book my appointment')}
                </button>
                <p className="text-xs text-gray-500 leading-relaxed text-center">
                  {t.lang === 'en' ? (
                    <>By tapping the button, your name and phone number are passed to the business to provide the service. Details in the <Link href="/privacy" target="_blank" className="underline">privacy policy</Link> and the <Link href="/terms" target="_blank" className="underline">terms</Link>.</>
                  ) : (
                    <>בלחיצה על הכפתור שמך ומספר הטלפון שלך יועברו לעסק לצורך מתן השירות. פרטים ב<Link href="/privacy" target="_blank" className="underline">מדיניות הפרטיות</Link> וב<Link href="/terms" target="_blank" className="underline">תקנון</Link>.</>
                  )}
                </p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
