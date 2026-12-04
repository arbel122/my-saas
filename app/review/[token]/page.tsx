'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getAuthHeader } from '@/app/utils/auth-client';
import { dirOf, tr, type SiteLang } from '@/app/utils/site-lang';

type AppointmentInfo = {
  customerName: string;
  date: string;
  siteName: string | null;
  googleReviewUrl?: string | null;
  reviewed: boolean;
  canReview: boolean;
  language?: SiteLang;
};

export default function ReviewPage() {
  const params = useParams();
  const router = useRouter();

  const token = params.token as string;

  const [appointment, setAppointment] = useState<AppointmentInfo | null>(null);
  const [notFound, setNotFound] = useState<boolean>(false);
  const [needsLogin, setNeedsLogin] = useState<boolean>(false);
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string>('');
  // שפת אתר העסק. עד שהתור נטען: לפי ?lang=en בקישור
  const [linkLang, setLinkLang] = useState<SiteLang>('he');
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('lang') === 'en') setLinkLang('en');
  }, []);
  const lang: SiteLang = appointment?.language ?? linkLang;
  const t = (he: string, en: string) => tr(lang, he, en);
  const dir = dirOf(lang);
  const enDate = (d: string) => (lang === 'en' ? d.replace(/^(\d{4})-(\d{2})-(\d{2})/, '$3/$2/$1').replace(' בשעה ', ' at ') : d);

  useEffect(() => {
    async function fetchDetails() {
      if (!token) return;
      try {
        const res = await fetch(`/api/appointments/${encodeURIComponent(token)}`, { headers: { ...(await getAuthHeader()) } });
        if (res.status === 401) {
          setNeedsLogin(true);
          return;
        }
        if (!res.ok) {
          setNotFound(true);
          return;
        }
        setAppointment(await res.json());
      } catch {
        setNotFound(true);
      } finally {
        setIsLoading(false);
      }
    }

    fetchDetails();
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitError('');

    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getAuthHeader()) },
        body: JSON.stringify({ token, rating, comment }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setSubmitError(t(data.error || 'אירעה שגיאה בשמירת הביקורת. נסו שוב.', 'Could not save your review. Please try again.'));
        return;
      }

      setIsSubmitted(true);
    } catch {
      setSubmitError(t('אירעה שגיאה בשמירת הביקורת. בדקו את החיבור ונסו שוב.', 'Could not save your review. Check your connection and try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div dir={dir} lang={lang} className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-gray-500 font-bold text-lg">{t('טוען את פרטי התור...', 'Loading your appointment...')}</div>
      </div>
    );
  }

  if (needsLogin) {
    return (
      <div dir={dir} lang={lang} className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <div className="bg-white rounded-[2rem] p-8 max-w-md w-full shadow-xl border border-gray-100 text-center">
          <div className="text-5xl mb-3">🔐</div>
          <h1 className="text-2xl font-extrabold text-gray-900 mb-2">{t('צריך להתחבר', 'Please sign in')}</h1>
          <p className="text-gray-600 mb-6">{t('התחברו לחשבון שקבע את התור כדי להשאיר ביקורת.', 'Sign in to the account that booked the appointment to leave a review.')}</p>
          <a href={`/login?next=${encodeURIComponent(`/review/${token}`)}`} className="block w-full bg-gray-900 text-white font-bold py-3.5 rounded-xl hover:bg-black transition-all">
            {t('התחברות / הרשמה', 'Sign in / Sign up')}
          </a>
        </div>
      </div>
    );
  }

  if (notFound || !appointment) {
    return (
      <div dir={dir} lang={lang} className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <div className="bg-white rounded-[2rem] p-8 max-w-md w-full shadow-xl border border-gray-100 text-center">
          <h1 className="text-2xl font-extrabold text-gray-900 mb-2">{t('הקישור לא תקין', 'This link is not valid')}</h1>
          <p className="text-gray-600 mb-6">{t('לא מצאנו את התור. ייתכן שהוא בוטל או שהקישור שגוי.', 'We could not find the appointment. It may have been cancelled, or the link is wrong.')}</p>
          <button
            onClick={() => router.push('/')}
            className="w-full bg-gray-900 text-white font-bold py-3.5 rounded-xl hover:bg-black transition-all"
          >
            {t('חזרה לדף הבית', 'Back to the home page')}
          </button>
        </div>
      </div>
    );
  }

  if (!appointment.canReview && !isSubmitted && !appointment.reviewed) {
    return (
      <div dir={dir} lang={lang} className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <div className="bg-white rounded-[2rem] p-8 max-w-md w-full shadow-xl border border-gray-100 text-center">
          <div className="text-6xl mb-4">⏳</div>
          <h1 className="text-2xl font-extrabold text-gray-900 mb-2">{t('עוד לא הגיע הזמן לביקורת', 'It is not time for a review yet')}</h1>
          <p className="text-gray-600 mb-2">{t('אפשר להשאיר ביקורת אחרי שהתור מתקיים.', 'You can leave a review after your appointment takes place.')}</p>
          <p className="text-gray-800 font-bold mb-6">{t('התור שלכם:', 'Your appointment:')} {enDate(appointment.date)}</p>
          <p className="text-sm text-gray-500">{t('שמרו את הקישור הזה וחזרו אליו אחרי התור.', 'Keep this link and come back to it after your appointment.')}</p>
        </div>
      </div>
    );
  }

  if (isSubmitted || appointment.reviewed) {
    return (
      <div dir={dir} lang={lang} className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <div className="bg-white rounded-[2rem] p-8 max-w-md w-full shadow-xl border border-gray-100 text-center">
          <div className="text-6xl mb-4">⭐</div>
          <h1 className="text-2xl font-extrabold text-gray-900 mb-2">
            {isSubmitted ? t('תודה רבה על חוות הדעת!', 'Thank you for your review!') : t('כבר השארת ביקורת על התור הזה', 'You already reviewed this appointment')}
          </h1>
          <p className="text-gray-600 mb-6">
            {isSubmitted
              ? t('הדירוג והתגובה שלך נשמרו בהצלחה ועוזרים לנו להשתפר.', 'Your rating and comment were saved and help us improve.')
              : t('תודה! אפשר להשאיר ביקורת אחת לכל תור.', 'Thank you! You can leave one review per appointment.')}
          </p>
          {isSubmitted && rating >= 4 && appointment.googleReviewUrl && (
            <a
              href={appointment.googleReviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full bg-blue-600 text-white font-bold py-3.5 rounded-xl hover:bg-blue-700 transition-all mb-3"
            >
              {t('שמחים שנהניתם! אפשר לכתוב גם בגוגל', 'Glad you enjoyed it! You can also review us on Google')}
            </a>
          )}
          <button
            onClick={() => router.push('/')}
            className="w-full bg-gray-900 text-white font-bold py-3.5 rounded-xl hover:bg-black transition-all"
          >
            {t('חזרה לדף הבית', 'Back to the home page')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div dir={dir} lang={lang} className="min-h-screen flex items-center justify-center bg-gray-50 p-4 font-sans">
      <div className="bg-white rounded-[2.5rem] p-8 md:p-10 max-w-lg w-full shadow-2xl border border-gray-100">
        <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 text-center mb-2">
          {t('איך הייתה החוויה שלך?', 'How was your experience?')}
        </h1>
        <p className="text-gray-500 text-center mb-8 text-sm">
          {appointment.siteName ? t(`דרג את השירות אצל ${appointment.siteName}`, `Rate the service at ${appointment.siteName}`) : t('נשמח לשמוע את חוות דעתך על התור', 'We would love to hear about your appointment')}
        </p>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="flex flex-col items-center gap-2">
            <label className="text-sm font-bold text-gray-700">{t('דירוג בכוכבים:', 'Star rating:')}</label>
            <div className="flex gap-2" dir="ltr">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={t(`${star} כוכבים`, `${star} stars`)}
                  className="text-4xl transition-transform hover:scale-125 focus:outline-none"
                >
                  {star <= rating ? '⭐' : '☆'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">{t('חוות דעת מילולית:', 'Your review:')}</label>
            <textarea
              rows={4}
              maxLength={1000}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={t('ספר לנו מה אהבת או מה ניתן לשפר...', 'Tell us what you liked or what we could improve...')}
              className="w-full p-4 rounded-2xl border border-gray-200 bg-gray-50 text-gray-800 outline-none focus:border-blue-500 focus:bg-white transition-all resize-none text-sm font-medium"
            />
          </div>

          {submitError && (
            <p className="text-sm font-bold text-red-600 bg-red-50 rounded-xl p-3 text-center">{submitError}</p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-extrabold py-4 rounded-2xl transition-all shadow-xl shadow-blue-600/20 disabled:opacity-50"
          >
            {isSubmitting ? t('שומר ביקורת...', 'Saving...') : t('שלח חוות דעת ✨', 'Send review ✨')}
          </button>
          <p className="text-xs text-gray-500 text-center leading-relaxed">
            {lang === 'en' ? (
              <>Your review will be shown on the business&apos;s site with your first name and the first letter of your last name. Details in the <a href="/privacy" target="_blank" className="underline">privacy policy</a>.</>
            ) : (
              <>הביקורת תוצג באתר העסק בשם הפרטי שלך ובאות הראשונה של שם המשפחה. פרטים ב<a href="/privacy" target="_blank" className="underline">מדיניות הפרטיות</a>.</>
            )}
          </p>
        </form>
      </div>
    </div>
  );
}
