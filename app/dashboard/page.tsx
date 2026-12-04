'use client';

import { useEffect, useRef, useState } from 'react';
import { supabase } from '../utils/supabase';
import { supportWhatsappUrl } from '../utils/config';
import Link from 'next/link';
import InstallAppButton from '../components/InstallAppButton';
import Logo from '../components/Logo';
import ReminderButton from '../components/ReminderButton';
import AppointmentsCalendar from '../components/AppointmentsCalendar';
import SiteStats from '../components/SiteStats';
import SiteQrModal from '../components/SiteQrModal';
import StaffManager, { type StaffMember } from '../components/StaffManager';
import { getAuthHeader } from '../utils/auth-client';
import { accountTypeOf } from '../utils/account-type';
import { dayLabel, formatApptDate } from '../utils/reminders';
import { useRouter } from 'next/navigation';
import { useUiT } from '../components/SiteLangContext';
import LangSwitch from '../components/LangSwitch';
import { siteLangOf, tr } from '../utils/site-lang';

export default function DashboardPage() {
  const [sites, setSites] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  // כל התורים (גם שעברו החודש), ליומן השבועי. הטבלה מציגה רק תורים עתידיים.
  const [allAppointments, setAllAppointments] = useState<any[]>([]);
  const [apptView, setApptView] = useState<'week' | 'list'>('week');
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [staffSiteId, setStaffSiteId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState<string>('');
  const [isPro, setIsPro] = useState(false);
  const [endsAt, setEndsAt] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showSubscription, setShowSubscription] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');
  type ManagedReview = {
    id: string;
    siteName: string;
    name: string;
    rating: number;
    comment: string | null;
    createdAt: string;
    appointmentDate: string | null;
    hidden: boolean;
  };
  const [reviews, setReviews] = useState<ManagedReview[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [qrSite, setQrSite] = useState<any>(null);
  const [customerOnly, setCustomerOnly] = useState(false);
  const [apptNotice, setApptNotice] = useState('');
  // התורים שהיו ביומן בטעינה הקודמת, כדי להבחין בתור חדש או בתור שבוטל
  const knownApptIds = useRef<Set<string> | null>(null);
  const router = useRouter();
  const t = useUiT();
  // תאריך התור כפי שנשמר ("2026-01-05 בשעה 10:00"), ובאנגלית "at" במקום "בשעה"
  const apptDate = (d: string) => (t.lang === 'en' ? formatApptDate(d).replace(' בשעה ', ' at ') : formatApptDate(d));
  const dateLocale = t.lang === 'en' ? 'en-GB' : 'he-IL';

  useEffect(() => {
    const cleanPaymentParamAndFetch = async () => {
      const params = new URLSearchParams(window.location.search);
      if (params.get('status') === 'success') {
        // מנקים את הפרמטר מהכתובת בלבד. הרשאות Pro נקבעות בשרת.
        window.history.replaceState(null, '', '/dashboard');
      }
      if (params.get('subscription') === '1') {
        setShowSubscription(true);
        window.history.replaceState(null, '', '/dashboard');
      }

      fetchSitesAndAppointments();
    };

    cleanPaymentParamAndFetch();
  }, []);

  // הצוות של העסקים (אם יש), להצגת שם המטפל ביומן ולניהול הצוות
  const fetchStaff = async () => {
    try {
      const res = await fetch('/api/staff', { headers: { ...(await getAuthHeader()) } });
      const data = await res.json().catch(() => ({}));
      setStaffList(res.ok && Array.isArray(data.staff) ? data.staff : []);
    } catch {
      setStaffList([]);
    }
  };

  // טוען את התורים של האתרים. נקרא בטעינה הראשונה וגם מדי כמה שניות ברקע.
  const loadAppointments = async (siteIds: string[]) => {
    const { data: apptsData, error: apptsError } = await supabase
      .from('appointments')
      .select('*')
      .in('site_id', siteIds)
      .order('starts_at', { ascending: true });
    if (apptsError) throw apptsError;
    const rows = apptsData || [];

    const now = new Date();
    const validAppointments = rows.filter((appt: any) => {
      if (!appt.date) return true;
      const dateMatch = appt.date.match(/(\d{4}-\d{2}-\d{2})/);
      const timeMatch = appt.date.match(/(\d{2}:\d{2})/);
      if (dateMatch) {
        const apptDateTime = new Date(`${dateMatch[1]}T${timeMatch ? timeMatch[1] : '00:00'}:00`);
        return apptDateTime >= now;
      }
      return true;
    });

    // הודעה כשנקבע תור חדש או כשתור בוטל מאז הטעינה הקודמת
    const ids = new Set<string>(rows.map((a: any) => String(a.id)));
    const before = knownApptIds.current;
    if (before) {
      const added = rows.filter((a: any) => !before.has(String(a.id)));
      const removed = [...before].filter((id) => !ids.has(id)).length;
      if (added.length > 0) {
        setApptNotice(`${t('נקבע תור חדש:', 'New booking:')} ${added[0].customer_name}, ${apptDate(added[0].date)}${added.length > 1 ? t(` ועוד ${added.length - 1}`, ` and ${added.length - 1} more`) : ''}`);
      } else if (removed > 0) {
        setApptNotice(removed === 1 ? t('לקוח ביטל תור, והיומן התעדכן.', 'A customer cancelled a booking. The calendar is updated.') : t(`${removed} תורים בוטלו, והיומן התעדכן.`, `${removed} bookings were cancelled. The calendar is updated.`));
      }
    }
    knownApptIds.current = ids;
    setAppointments(validAppointments);
    setAllAppointments(rows);
  };

  // היומן מתרענן לבד: כל חצי דקה כשהדף פתוח, וגם ברגע שחוזרים אליו מלשונית אחרת או מהטלפון
  useEffect(() => {
    if (customerOnly || sites.length === 0) return;
    const ids = sites.map((s: any) => s.id);
    const refresh = () => {
      if (document.visibilityState === 'visible') loadAppointments(ids).catch(() => {});
    };
    const timer = setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sites, customerOnly]);

  useEffect(() => {
    if (!apptNotice) return;
    const timer = setTimeout(() => setApptNotice(''), 15000);
    return () => clearTimeout(timer);
  }, [apptNotice]);

  const fetchSitesAndAppointments = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        router.push('/login');
        return;
      }

      setUserEmail(user.email || 'User');
      // חשבון לקוח בלבד: אין לו דשבורד של עסק (אפשר להוסיף את זה בלחיצה)
      if (accountTypeOf(user) === 'customer') {
        setCustomerOnly(true);
        return;
      }
      const { data: proRow } = await supabase
        .from('pro_users')
        .select('is_active, ends_at')
        .eq('user_id', user.id)
        .maybeSingle();
      setIsPro(proRow?.is_active === true);
      // מציגים תאריך סיום רק אם הוא עדיין בעתיד
      setEndsAt(proRow?.ends_at && new Date(proRow.ends_at).getTime() > Date.now() ? proRow.ends_at : null);

      const { data: sitesData, error: sitesError } = await supabase
        .from('sites')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (sitesError) throw sitesError;
      const userSites = sitesData || [];
      setSites(userSites);
      fetchReviews();
      fetchStaff();

      if (userSites.length > 0) await loadAppointments(userSites.map((s: any) => s.id));
    } catch (error: any) {
      alert(t('שגיאה בשליפת הנתונים: ', 'Could not load your data: ') + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t('האם אתה בטוח שברצונך למחוק אתר זה? לא ניתן לבטל פעולה זו.', 'Delete this site? This cannot be undone.'))) return;
    
    try {
      const { error } = await supabase.from('sites').delete().eq('id', id);
      if (error) throw error;
      
      setSites(sites.filter(site => site.id !== id));
      setAppointments(appointments.filter(appt => appt.site_id !== id));
      setAllAppointments(allAppointments.filter(appt => appt.site_id !== id));
      knownApptIds.current = null;
    } catch (error: any) {
      alert(t('שגיאה במחיקת האתר: ', 'Could not delete the site: ') + error.message);
    }
  };

  const handleEdit = (site: any) => {
    const siteToEdit = {
      ...site.content,
      id: site.id
    };
    
    localStorage.setItem('generatedSite', JSON.stringify(siteToEdit));
    router.push('/create');
  };

  const fetchReviews = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      const res = await fetch('/api/reviews/manage', { headers: { Authorization: `Bearer ${session.access_token}` } });
      if (res.ok) setReviews((await res.json()).reviews ?? []);
    } catch {
      // לא מציגים את אזור הביקורות אם הטעינה נכשלה
    }
  };

  const toggleReviewHidden = async (review: ManagedReview) => {
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch('/api/reviews/manage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
      body: JSON.stringify({ reviewId: review.id, hidden: !review.hidden }),
    });
    if (res.ok) {
      setReviews((prev) => prev.map((r) => (r.id === review.id ? { ...r, hidden: !r.hidden } : r)));
    } else {
      alert(t('שגיאה בעדכון הביקורת. נסו שוב.', 'Could not update the review. Please try again.'));
    }
  };

  const handleCancelSubscription = async () => {
    if (!confirm(t('לבטל את המנוי? האתר שלך יישאר באוויר עד סוף התקופה ששולמה, ואחר כך יורד מהאוויר.', 'Cancel your plan? Your site stays live until the end of the paid period, then goes offline.'))) return;
    setIsCancelling(true);
    setCancelError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch('/api/paypal/cancel', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t('שגיאה בביטול המנוי', 'Could not cancel the plan'));

      setEndsAt(data.endsAt ?? null);
      if (!data.endsAt) setIsPro(false);
      fetchSitesAndAppointments();
    } catch (error) {
      setCancelError(error instanceof Error ? error.message : t('שגיאה בביטול המנוי', 'Could not cancel the plan'));
    } finally {
      setIsCancelling(false);
    }
  };

  const subscriptionEnds = endsAt ? new Date(endsAt) : null;

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  const handleCreateNewSite = () => {
    localStorage.removeItem('generatedSite');
    router.push('/create');
  };

  // כתובת האתר הציבורי של עסק (כתובת קריאה אם יש, אחרת לפי המזהה)
  const siteLink = (site: any) =>
    `${window.location.origin}${site.content?.slug ? `/b/${encodeURIComponent(site.content.slug)}` : `/site/${site.id}`}`;

  const copySiteLink = async (site: any) => {
    const url = siteLink(site);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt(t('העתקו את הקישור:', 'Copy the link:'), url);
    }
    setCopiedId(site.id);
    setTimeout(() => setCopiedId((id) => (id === site.id ? null : id)), 2000);
  };

  // פותח את וואטסאפ עם הודעה מוכנה, והמשתמש בוחר למי לשלוח
  const shareSiteLink = (site: any) => {
    const name = site.content?.businessName || site.name || '';
    window.open(`https://wa.me/?text=${encodeURIComponent(`${name}: ${siteLink(site)}`)}`, '_blank', 'noopener,noreferrer');
  };

  const becomeBoth = async () => {
    const { error } = await supabase.auth.updateUser({ data: { account_type: 'both' } });
    if (error) {
      alert(t('שגיאה בעדכון החשבון. נסו שוב.', 'Could not update your account. Please try again.'));
      return;
    }
    setCustomerOnly(false);
    setLoading(true);
    fetchSitesAndAppointments();
  };

  if (!loading && customerOnly) {
    return (
      <div dir={t.dir} className="min-h-screen flex items-center justify-center bg-[#fafafa] font-sans p-6">
        <div className="bg-white rounded-3xl shadow-xl border border-gray-100 max-w-md w-full p-8 space-y-4 text-center">
          <h1 className="text-2xl font-black text-gray-900">{t('זה חשבון לקוח', 'This is a customer account')}</h1>
          <p className="text-gray-600">{t('הדשבורד מיועד לבעלי עסקים. אם יש לכם גם עסק, אפשר להוסיף את זה לחשבון, והחשבון ימשיך לעבוד גם ללקוחות.', 'The dashboard is for business owners. If you also have a business, you can add it to your account, and it will keep working for bookings too.')}</p>
          <Link href="/my-appointments" className="block w-full bg-gray-900 text-white font-bold py-3 rounded-xl hover:bg-black">
            {t('לתורים שלי', 'My appointments')}
          </Link>
          <button onClick={becomeBoth} className="block w-full bg-blue-600 text-white font-bold py-3 rounded-xl hover:bg-blue-700">
            {t('אני גם בעל עסק', 'I also own a business')}
          </button>
          <button onClick={handleLogout} className="text-sm font-bold text-gray-500 underline py-2">
            {t('התנתקות', 'Log out')}
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#fafafa] font-sans">
        <div className="animate-pulse flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xl font-bold text-gray-400">{t('טוען את סביבת העבודה...', 'Loading your workspace...')}</p>
        </div>
      </div>
    );
  }

  return (
    <div dir={t.dir} className="min-h-screen bg-[#fafafa] font-sans text-gray-900 selection:bg-blue-100 relative">
      
      {qrSite && (
        <SiteQrModal
          // כתובת לפי מזהה: קצרה (קוד פשוט לסריקה) ולא משתנה לעולם, גם אחרי עריכות
          url={`${window.location.origin}/site/${qrSite.id}?utm_source=qr`}
          businessName={qrSite.content?.businessName || qrSite.name || t('העסק', 'The business')}
          // הכיתוב על הפוסטר מיועד ללקוחות, ולכן הוא בשפה הראשית של האתר ולא בשפת הדשבורד
          caption={qrSite.content?.bookingEnabled === false ? tr(siteLangOf(qrSite.content), 'סרקו וכנסו לאתר שלנו', 'Scan to visit our website') : tr(siteLangOf(qrSite.content), 'סרקו וקבעו תור', 'Scan to book')}
          onClose={() => setQrSite(null)}
        />
      )}

      {showSubscription && (
        <div className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-8 relative space-y-5">
            <button onClick={() => setShowSubscription(false)} aria-label={t('סגור', 'Close')} className="absolute top-4 end-4 bg-gray-100 text-gray-600 hover:bg-gray-200 w-10 h-10 rounded-full text-xl">×</button>
            <h2 className="text-2xl font-extrabold text-gray-900">{t('ניהול מנוי', 'Manage plan')}</h2>

            {subscriptionEnds ? (
              <>
                <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4 text-orange-900 space-y-1">
                  <p className="font-bold">{t('המנוי בוטל', 'Plan cancelled')}</p>
                  <p className="text-sm">{t('האתר שלך נשאר באוויר עד', 'Your site stays live until')} <strong>{subscriptionEnds.toLocaleDateString(dateLocale)}</strong>. {t('אחרי התאריך הזה הוא יורד מהאוויר, והנתונים שלך נשמרים.', 'After that date it goes offline, and your data is kept.')}</p>
                </div>
                <button onClick={() => router.push('/checkout')} className="w-full bg-blue-600 text-white font-bold py-3 rounded-xl hover:bg-blue-700">{t('חדש את המנוי', 'Renew plan')}</button>
              </>
            ) : isPro ? (
              <>
                <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 text-blue-900 space-y-1">
                  <p className="font-bold">{t('מסלול Pro פעיל', 'Pro plan active')}</p>
                  <p className="text-sm">{t('29 ₪ לחודש. הביטול נכנס לתוקף בסוף התקופה ששולמה, והאתר נשאר באוויר עד אז.', '29 ₪ a month. Cancelling takes effect at the end of the paid period, and the site stays live until then.')}</p>
                </div>
                {cancelError && <p className="text-sm font-bold text-red-600 bg-red-50 rounded-xl p-3">{cancelError}</p>}
                <button onClick={handleCancelSubscription} disabled={isCancelling} className="w-full bg-red-50 text-red-600 font-bold py-3 rounded-xl hover:bg-red-100 disabled:opacity-60">
                  {isCancelling ? t('מבטל...', 'Cancelling...') : t('בטל מנוי', 'Cancel plan')}
                </button>
                <p className="text-xs text-gray-500 text-center">{t('אפשר לבטל גם ישירות מחשבון ה-PayPal שלך.', 'You can also cancel directly from your PayPal account.')}</p>
              </>
            ) : (
              <>
                <p className="text-gray-600 text-sm">{t('אין לך מנוי פעיל. אתרים שלא שולם עליהם נשארים טיוטה, ולא גלויים לגולשים.', 'You have no active plan. Unpaid sites stay as drafts and are not visible to visitors.')}</p>
                <button onClick={() => router.push('/checkout')} className="w-full bg-blue-600 text-white font-bold py-3 rounded-xl hover:bg-blue-700">{t('שדרג ל-Pro ופרסם', 'Upgrade to Pro and publish')}</button>
              </>
            )}
          </div>
        </div>
      )}

      <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-gray-200/50">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" aria-label={t('Opnyx, דף הבית', 'Opnyx, home')} className="flex-shrink-0 me-1 py-2">
              <Logo size={28} tone="light" />
            </Link>
            <div className="hidden sm:flex w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold text-lg shadow-md">
              {userEmail.charAt(0).toUpperCase()}
            </div>
            <div className="hidden md:block">
              <p className="text-sm font-bold text-gray-800 flex items-center gap-2">
                {userEmail.split('@')[0]}
                {isPro && <span className="bg-blue-600 text-white text-xs px-2 py-0.5 rounded-full font-bold">PRO</span>}
              </p>
              <p className="text-xs text-gray-500">{t('ניהול עסק', 'Business admin')}</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4 relative">
            <LangSwitch className="hidden sm:block text-sm font-bold text-gray-600 hover:text-gray-900 px-2 py-2" />
            <InstallAppButton />
            <Link href="/my-appointments" className="hidden sm:block text-sm font-bold text-gray-600 hover:text-gray-900 px-2 py-2">
              {t('התורים שלי', 'My appointments')}
            </Link>
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="bg-white px-4 py-2.5 rounded-full shadow-sm border border-gray-200 hover:bg-gray-50 hover:scale-105 transition-all z-50 flex items-center gap-2 text-sm font-bold text-gray-700"
              title={t('הגדרות חשבון', 'Account settings')}
              aria-label={t('הגדרות חשבון', 'Account settings')}
            >
              <span className="hidden sm:inline">{t('הגדרות חשבון', 'Account settings')}</span>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></svg>
            </button>
            
            {showSettings && (
              <div className="absolute top-14 end-0 bg-white border border-gray-100 shadow-2xl rounded-xl w-48 overflow-hidden flex flex-col z-[100]">
                <button 
                  className="px-4 py-3 text-start hover:bg-gray-50 border-b text-gray-700 transition font-medium flex justify-between items-center"
                  onClick={() => setShowSettings(false)}
                >
                  <span>{t('סגור חלון', 'Close menu')}</span>
                  
                </button>
                <Link href="/" className="px-4 py-3 text-start hover:bg-gray-50 text-gray-700 border-b transition font-medium flex justify-between items-center">
                  <span>{t('דף הבית', 'Home')}</span>
                </Link>
                <Link href="/my-appointments" className="px-4 py-3 text-start hover:bg-gray-50 text-gray-700 border-b transition font-medium flex justify-between items-center">
                  <span>{t('התורים שלי כלקוח', 'My appointments as a customer')}</span>
                </Link>
                <Link href="/account" className="px-4 py-3 text-start hover:bg-gray-50 text-gray-700 border-b transition font-medium flex justify-between items-center">
                  <span>{t('סוג החשבון', 'Account type')}</span>
                </Link>
                <div className="px-4 py-3 border-b flex justify-between items-center text-gray-700 font-medium">
                  <span>{t('שפה', 'Language')}</span>
                  <LangSwitch className="text-sm font-bold text-blue-700" />
                </div>
                {!isPro && (
                  <Link href="/pricing" className="px-4 py-3 text-start hover:bg-gray-50 text-gray-700 border-b transition font-medium flex justify-between items-center">
                    <span>{t('מחיר ושדרוג ל-Pro', 'Pricing and Pro upgrade')}</span>
                  </Link>
                )}
                <button
                  className="px-4 py-3 text-start hover:bg-blue-50 text-blue-700 border-b transition font-medium flex justify-between items-center"
                  onClick={() => { setShowSettings(false); setShowSubscription(true); }}
                >
                  <span>{t('ניהול מנוי', 'Manage plan')}</span>
                  
                </button>
                <a
                  href={supportWhatsappUrl(isPro ? t('היי, אני מנוי Pro ואשמח לעזרה עם האתר שלי.', 'Hi, I am a Pro subscriber and would like help with my site.') : t('היי, אשמח לשמוע פרטים נוספים על חבילת ה-Pro של Opnyx.', 'Hi, I would like to hear more about the Opnyx Pro plan.'))}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-3 text-start hover:bg-green-50 text-green-700 border-b transition font-medium flex justify-between items-center"
                >
                  <span>{t('תמיכה בוואטסאפ', 'WhatsApp support')}</span>
                  
                </a>
                <button
                  className="px-4 py-3 text-start hover:bg-red-50 text-red-600 transition font-medium flex justify-between items-center"
                  onClick={handleLogout}
                >
                  <span>{t('התנתקות', 'Log out')}</span>
                  
                </button>
              </div>
            )}

            <button 
              onClick={handleCreateNewSite}
              className="bg-gray-900 text-white px-6 py-2.5 rounded-full font-semibold shadow-lg shadow-gray-900/20 hover:bg-gray-800 transition-all hover:scale-105 active:scale-95 text-sm flex items-center gap-2"
            >
              <span>{t('+ יצירת אתר', '+ New site')}</span>
            </button>
          </div>
        </div>
      </nav>

      <main className="p-6 md:p-12 max-w-7xl mx-auto">
        <header className="mb-12">
          <h1 className="text-4xl md:text-5xl font-black text-gray-900 mb-3 tracking-tight">
            {t('הדשבורד שלי', 'My dashboard')}
          </h1>
          <p className="text-gray-500 text-lg">{t('כאן תוכל לנהל את האתרים שלך ולעקוב אחר התורים של הלקוחות.', 'Manage your sites and keep track of customer bookings.')}</p>

          {/* פעולות מהירות */}
          <div className="flex flex-wrap gap-3 mt-6">
            <button onClick={handleCreateNewSite} className="bg-gray-900 text-white px-5 py-3 rounded-xl font-bold text-sm hover:bg-black transition-colors">
              {t('יצירת אתר חדש', 'Create a new site')}
            </button>
            {isPro ? (
              <button onClick={() => setShowSubscription(true)} className="bg-white border border-gray-200 text-gray-700 px-5 py-3 rounded-xl font-bold text-sm hover:bg-gray-50 transition-colors">
                {t('ניהול מנוי', 'Manage plan')}
              </button>
            ) : (
              sites.length > 0 && (
                <Link href="/pricing" className="bg-blue-600 text-white px-5 py-3 rounded-xl font-bold text-sm hover:bg-blue-700 transition-colors">
                  {t('פרסום האתר ושדרוג ל-Pro', 'Publish your site with Pro')}
                </Link>
              )
            )}
            <a
              href={supportWhatsappUrl(isPro ? t('היי, אני מנוי Pro ואשמח לעזרה עם האתר שלי.', 'Hi, I am a Pro subscriber and would like help with my site.') : t('היי, אשמח לעזרה עם האתר שלי ב-Opnyx.', 'Hi, I would like help with my Opnyx site.'))}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-white border border-gray-200 text-gray-700 px-5 py-3 rounded-xl font-bold text-sm hover:bg-gray-50 transition-colors"
            >
              {t('שאלה? כתבו לנו בוואטסאפ', 'Questions? Message us on WhatsApp')}
            </a>
          </div>
        </header>

        {staffSiteId && (() => {
          const site = sites.find((x: any) => x.id === staffSiteId);
          if (!site) return null;
          return (
            <StaffManager
              siteId={site.id}
              businessName={site.content?.businessName || site.name || t('העסק', 'The business')}
              serviceNames={(site.content?.services || []).map((v: any) => v.name).filter(Boolean)}
              staff={staffList}
              onRefresh={fetchStaff}
              onClose={() => setStaffSiteId(null)}
            />
          );
        })()}

        {/* --- איך נמצאים בגוגל --- */}
        {sites.some((s: any) => s.is_pro) && (
          <section className="mb-12 bg-blue-50 border border-blue-100 rounded-3xl p-6 md:p-8">
            <h2 className="text-xl md:text-2xl font-black text-gray-900 mb-2">{t('איך הלקוחות ימצאו אתכם בגוגל?', 'How will customers find you on Google?')}</h2>
            <p className="text-gray-600 text-sm mb-4 leading-relaxed">
              {t('כשמחפשים "קצביה בירושלים", גוגל מציג קודם את', 'When people search for "butcher in Jerusalem", Google first shows')} <strong>{t('המפה והעסקים עם פרופיל', 'the map and businesses with a profile')}</strong>{t(', ואחר כך אתרים. האתר שלכם מוכן לגוגל, ופרופיל חינמי יעזור לו מאוד:', ', and only then websites. Your site is ready for Google, and a free profile will help it a lot:')}
            </p>
            <ol className="list-decimal ps-5 space-y-1.5 text-sm text-gray-700 mb-5">
              <li>{t('פתחו פרופיל בחינם ב-Google Business Profile, עם אותו שם וכתובת כמו באתר.', 'Open a free Google Business Profile, with the same name and address as on your site.')}</li>
              <li>{t('הוסיפו בפרופיל את קישור האתר, שעות פעילות ותמונות.', 'Add your site link, opening hours and photos to the profile.')}</li>
              <li>{t('בקשו מלקוחות מרוצים לכתוב ביקורת בגוגל.', 'Ask happy customers to write a Google review.')}</li>
              <li>{t('שתפו את קישור האתר בוואטסאפ, באינסטגרם ובפייסבוק. קישורים מביאים אמינות וגולשים.', 'Share your site link on WhatsApp, Instagram and Facebook. Links bring trust and visitors.')}</li>
            </ol>
            <a href="https://business.google.com" target="_blank" rel="noopener noreferrer" className="inline-block bg-blue-600 hover:bg-blue-700 text-white font-bold px-5 py-2.5 rounded-full text-sm">
              {t('לפתיחת פרופיל בגוגל', 'Open a Google profile')}
            </a>
            <p className="text-xs text-gray-500 mt-3">{t('דירוג בגוגל לוקח זמן (שבועות עד חודשים) ותלוי בתחרות. אי אפשר להבטיח מקום מסוים.', 'Ranking on Google takes time (weeks to months) and depends on competition. No specific position can be guaranteed.')}</p>
          </section>
        )}

        {isPro && <SiteStats />}

        {/* --- אזור יומן התורים --- */}
        <section className="mb-16">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl md:text-3xl font-black text-gray-900 tracking-tight">{t('יומן תורים', 'Bookings')}</h2>
              <p className="text-gray-500 text-sm mt-1">{t('כל הלקוחות שקבעו תורים אצל העסקים שלך', 'Every customer who booked with your businesses')}</p>
            </div>
            <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-full p-1">
              {([['week', t('יומן שבועי', 'Week view')], ['list', `${t('רשימה', 'List')} (${appointments.length})`]] as const).map(([key, label]) => (
                <button key={key} onClick={() => setApptView(key)} className={`px-4 py-1.5 rounded-full text-sm font-bold ${apptView === key ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-50'}`}>{label}</button>
              ))}
            </div>
          </div>

          {apptNotice && (
            <div role="status" className="mb-4 flex items-center justify-between gap-3 bg-green-50 border border-green-200 text-green-900 rounded-2xl px-4 py-3 text-sm font-bold">
              <span>{apptNotice}</span>
              <button type="button" onClick={() => setApptNotice('')} aria-label={t('סגור', 'Close')} className="text-green-700 px-2 text-lg">&times;</button>
            </div>
          )}

          {apptView === 'week' ? (
            <AppointmentsCalendar
              appointments={allAppointments}
              sites={sites}
              staff={staffList}
              onCancelled={(id) => {
                knownApptIds.current?.delete(String(id));
                setAppointments((prev) => prev.filter((a) => a.id !== id));
                setAllAppointments((prev) => prev.filter((a) => a.id !== id));
              }}
            />
          ) : appointments.length === 0 ? (
            <div className="bg-white rounded-3xl border border-gray-100 p-8 text-center text-gray-400 shadow-sm">
              <p>{t('אין תורים להצגה כרגע (או שכל התורים עברו). ברגע שמישהו יקבע תור עתידי, הוא יופיע כאן מיד!', 'No bookings to show right now (or all of them are in the past). As soon as someone books, it will show up here.')}</p>
              {(() => {
                const published = sites.find((s: any) => s.is_pro);
                if (!published) return null;
                return (
                  <div className="mt-5 flex flex-wrap justify-center gap-3">
                    <button onClick={() => copySiteLink(published)} className="bg-blue-600 text-white px-5 py-2.5 rounded-xl font-bold text-sm hover:bg-blue-700 transition-colors">
                      {copiedId === published.id ? t('הקישור הועתק', 'Link copied') : t('העתק קישור לשליחה ללקוחות', 'Copy link to send to customers')}
                    </button>
                    <button onClick={() => shareSiteLink(published)} className="bg-green-50 text-green-700 border border-green-100 px-5 py-2.5 rounded-xl font-bold text-sm hover:bg-green-100 transition-colors">
                      {t('שיתוף בוואטסאפ', 'Share on WhatsApp')}
                    </button>
                  </div>
                );
              })()}
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-start border-collapse">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100 text-sm font-bold text-gray-500">
                      <th className="py-4 px-6">{t('שם הלקוח', 'Customer')}</th>
                      <th className="py-4 px-6">{t('טלפון נייד', 'Mobile')}</th>
                      <th className="py-4 px-6">{t('מועד התור והשירות', 'Time and service')}</th>
                      <th className="py-4 px-6">{t('שייך לאתר', 'Site')}</th>
                      {staffList.length > 0 && <th className="py-4 px-6">{t('מטפל', 'Staff')}</th>}
                      <th className="py-4 px-6">{t('תזכורת', 'Reminder')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-sm font-medium text-gray-700">
                    {appointments.map((appt) => {
                      const matchingSite = sites.find(s => s.id === appt.site_id);
                      return (
                        <tr key={appt.id} className="hover:bg-gray-50/50 transition-colors">
                          <td className="py-4 px-6 font-bold text-gray-900">{appt.customer_name}</td>
                          <td className="py-4 px-6">
                            <a href={`tel:${appt.customer_phone}`} className="text-blue-600 hover:underline font-bold">
                              <span dir="ltr">{appt.customer_phone}</span>
                            </a>
                          </td>
                          <td className="py-4 px-6">
                            {dayLabel(appt.starts_at, t.lang) && (
                              <span className="me-2 bg-amber-100 text-amber-800 text-xs font-bold px-2 py-0.5 rounded-full">{dayLabel(appt.starts_at, t.lang)}</span>
                            )}
                            {apptDate(appt.date)}
                          </td>
                          <td className="py-4 px-6 text-gray-500">
                            {matchingSite?.name || t('אתר עסקי', 'Business site')}
                          </td>
                          {staffList.length > 0 && (
                            <td className="py-4 px-6 text-gray-700">{staffList.find((m) => m.id === appt.staff_id)?.name || '-'}</td>
                          )}
                          <td className="py-4 px-6">
                            <ReminderButton appt={appt} businessName={matchingSite?.content?.businessName || matchingSite?.name || t('העסק', 'The business')} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* --- אזור ביקורות --- */}
        {reviews.length > 0 && (
          <section className="mb-16">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-2xl md:text-3xl font-black text-gray-900 tracking-tight">{t('ביקורות', 'Reviews')}</h2>
                <p className="text-gray-500 text-sm mt-1">{t('אפשר להסתיר ביקורת מזויפת או פוגענית. ביקורת מוסתרת לא מוצגת בכלל באתר.', 'You can hide a fake or abusive review. A hidden review is not shown on the site at all.')}</p>
              </div>
              <span className="bg-amber-50 text-amber-700 px-4 py-1.5 rounded-full font-bold text-sm border border-amber-100">
                {t('סה"כ:', 'Total:')} {reviews.length}
              </span>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              {reviews.map((review) => (
                <div key={review.id} className={`bg-white rounded-2xl border p-5 shadow-sm flex flex-col gap-3 ${review.hidden ? 'border-gray-200 opacity-60' : 'border-gray-100'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-gray-900">{review.name}</p>
                      <p className="text-xs text-gray-400">{review.siteName}{review.appointmentDate ? ` · ${review.appointmentDate}` : ''}</p>
                    </div>
                    <span className="text-amber-400 text-lg whitespace-nowrap" aria-label={`${review.rating} ${t('כוכבים', 'stars')}`}>{'★'.repeat(review.rating)}</span>
                  </div>
                  {review.comment && <p className="text-gray-700 text-sm">&quot;{review.comment}&quot;</p>}
                  <div className="flex items-center justify-between mt-auto pt-2 border-t border-gray-50">
                    <span className={`text-xs font-bold ${review.hidden ? 'text-gray-500' : 'text-green-600'}`}>{review.hidden ? t('מוסתרת מהאתר', 'Hidden from the site') : t('מוצגת באתר', 'Shown on the site')}</span>
                    <button
                      onClick={() => toggleReviewHidden(review)}
                      className={`text-sm font-bold px-4 py-1.5 rounded-full transition-colors ${review.hidden ? 'bg-green-50 text-green-700 hover:bg-green-100' : 'bg-red-50 text-red-600 hover:bg-red-100'}`}
                    >
                      {review.hidden ? t('הצג שוב', 'Show again') : t('הסתר', 'Hide')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* --- אזור ניהול האתרים --- */}
        <header className="mb-8 flex items-center justify-between gap-4">
          <h2 className="text-2xl md:text-3xl font-black text-gray-900 tracking-tight">{t('הפרויקטים שלי', 'My sites')}</h2>
          {sites.length > 0 && (
            <button onClick={handleCreateNewSite} className="bg-gray-900 text-white px-5 py-2.5 rounded-xl font-bold text-sm hover:bg-black transition-colors whitespace-nowrap">
              {t('יצירת אתר חדש', 'Create a new site')}
            </button>
          )}
        </header>

        {sites.length === 0 ? (
          <div className="bg-white/60 backdrop-blur-lg rounded-[2rem] border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-20 text-center max-w-3xl mx-auto transition-all">
            <h2 className="text-3xl font-bold text-gray-800 mb-4 tracking-tight">{t('הקנבס שלך ריק', 'Your canvas is empty')}</h2>
            <p className="text-gray-500 mb-10 text-lg max-w-md mx-auto leading-relaxed">
              {t('הגיע הזמן להפוך את הרעיון שלך למציאות. תן לבינה המלאכותית שלנו לבנות עבורך אתר מושלם תוך פחות מדקה.', 'Time to turn your idea into reality. Let our AI build you a great website in under a minute.')}
            </p>
            <button 
              onClick={handleCreateNewSite}
              className="inline-flex items-center gap-2 bg-blue-600 text-white px-10 py-4 rounded-full font-bold text-lg shadow-xl shadow-blue-600/20 hover:bg-blue-700 transition-all hover:-translate-y-1"
            >
              {t('התחל פרויקט חדש', 'Start a new site')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {sites.map((site) => (
              <div 
                key={site.id} 
                className="bg-white rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-gray-100/50 overflow-hidden hover:shadow-[0_20px_40px_rgb(0,0,0,0.08)] hover:-translate-y-2 transition-all duration-300 group flex flex-col h-full"
              >
                
                {/* אזור לחיץ לעריכה - התמונה העליונה */}
                <div 
                  onClick={() => handleEdit(site)}
                  className="h-48 flex items-center justify-center relative p-6 text-center overflow-hidden cursor-pointer" 
                  style={{ backgroundColor: site.content?.themeColor || '#2563eb' }}
                  title={t('לחץ כאן כדי להיכנס ולערוך את האתר', 'Click to edit the site')}
                >
                  <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent"></div>
                  <h3 className="text-2xl font-black text-white drop-shadow-md leading-tight relative z-10 transform group-hover:scale-105 transition-transform duration-500">
                    {site.content?.heroTitle?.substring(0, 40) || t('אתר ללא כותרת', 'Untitled site')}
                    {site.content?.heroTitle?.length > 40 ? '...' : ''}
                  </h3>
                </div>
                
                <div className="p-8 flex flex-col flex-grow bg-white relative">
                  
                  {site.is_pro ? (
                    <div className="absolute -top-5 start-8 bg-white px-4 py-1.5 rounded-full text-xs font-bold text-green-600 shadow-md border border-gray-100 flex items-center gap-2 pointer-events-none">
                      <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                      {t('באוויר', 'Live')}
                    </div>
                  ) : (
                    <Link href="/checkout" className="absolute -top-5 start-8 bg-orange-50 px-4 py-1.5 rounded-full text-xs font-bold text-orange-600 shadow-md border border-orange-200 flex items-center gap-2 hover:bg-orange-100">
                      <div className="w-2 h-2 bg-orange-400 rounded-full"></div>
                      {t('טיוטה, לחצו לפרסום', 'Draft, click to publish')}
                    </Link>
                  )}

                  <h4 
                    onClick={() => handleEdit(site)}
                    className="text-xl font-bold text-gray-900 mb-2 mt-2 cursor-pointer hover:text-blue-600 transition-colors"
                    title={t('לחץ לעריכת האתר', 'Click to edit the site')}
                  >
                    {site.name}
                  </h4>
                  
                  {/* --- תוספת הצפיות החכמה והחסימה שלה --- */}
                  <div className="flex items-center justify-between mb-6 border-b border-gray-50 pb-4">
                    <p className="text-sm text-gray-500 font-medium">
                      {t('עודכן:', 'Updated:')} {new Date(site.created_at).toLocaleDateString(dateLocale)}
                    </p>
                    
                    {isPro ? (
                      <div className="flex items-center gap-1.5 bg-blue-50 text-blue-700 px-3 py-1 rounded-full text-xs font-bold shadow-sm">
                        {site.views || 0} {t('צפיות', 'views')}
                      </div>
                    ) : (
                      <div 
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push('/pricing');
                        }}
                        className="flex items-center gap-1.5 bg-gray-100 text-gray-500 px-3 py-1 rounded-full text-xs font-bold shadow-sm cursor-pointer hover:bg-gray-200 transition-colors"
                        title={t('שדרג ל-Pro כדי לראות סטטיסטיקות', 'Upgrade to Pro to see stats')}
                      >
                        {t('סטטיסטיקות ב-Pro', 'Stats with Pro')}
                      </div>
                    )}
                  </div>
                  
                  {/* הפעולות הראשיות: עריכה, ופרסום או שיתוף */}
                  <div className="grid grid-cols-2 gap-3 mt-auto">
                    <button onClick={() => handleEdit(site)} className="bg-gray-900 text-white py-3 rounded-xl font-bold text-sm hover:bg-black transition-colors">
                      {t('עריכת האתר', 'Edit site')}
                    </button>
                    {site.is_pro ? (
                      <button onClick={() => copySiteLink(site)} className="bg-blue-600 text-white py-3 rounded-xl font-bold text-sm hover:bg-blue-700 transition-colors">
                        {copiedId === site.id ? t('הקישור הועתק', 'Link copied') : t('העתק קישור', 'Copy link')}
                      </button>
                    ) : (
                      <Link href="/checkout" className="bg-blue-600 text-white py-3 rounded-xl font-bold text-sm hover:bg-blue-700 transition-colors text-center">
                        {t('פרסום האתר', 'Publish site')}
                      </Link>
                    )}
                  </div>
                  {site.is_pro && (
                    <div className="grid grid-cols-2 gap-3 mt-3">
                      <button onClick={() => shareSiteLink(site)} className="bg-green-50 text-green-700 border border-green-100 py-3 rounded-xl font-bold text-sm hover:bg-green-100 transition-colors">
                        {t('שיתוף בוואטסאפ', 'Share on WhatsApp')}
                      </button>
                      <button onClick={() => setQrSite(site)} className="bg-white text-gray-800 border border-gray-200 py-3 rounded-xl font-bold text-sm hover:bg-gray-50 transition-colors">
                        {t('קוד QR', 'QR code')}
                      </button>
                    </div>
                  )}

                  {/* הכפתורים הנקיים למטה */}
                  <div className="flex gap-3 pt-3">
                    <Link 
                      href={site.content?.slug ? `/b/${encodeURIComponent(site.content.slug)}` : `/site/${site.id}`} 
                      target="_blank"
                      className="flex-1 bg-gray-50 border border-gray-100 text-gray-700 py-3 rounded-xl font-bold text-center hover:bg-gray-100 hover:text-gray-900 transition-all flex items-center justify-center gap-2 text-sm shadow-sm"
                    >
                      {t('צפה באתר', 'View site')}
                    </Link>
                    
                    <button
                      onClick={() => setStaffSiteId(site.id)}
                      className="px-4 flex justify-center items-center bg-white border border-gray-100 text-gray-700 rounded-xl hover:bg-blue-50 hover:text-blue-700 transition-all text-sm font-bold shadow-sm"
                      title={t('ניהול צוות', 'Manage staff')}
                    >
                      {t('צוות', 'Staff')}
                    </button>
                    <button 
                      onClick={() => handleDelete(site.id)}
                      className="w-14 flex justify-center items-center bg-white border border-gray-100 text-gray-400 rounded-xl hover:bg-red-50 hover:text-red-500 hover:border-red-100 transition-all text-lg shadow-sm"
                      title={t('מחיקת פרויקט', 'Delete site')}
                      aria-label={t('מחיקת פרויקט', 'Delete site')}
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" /></svg>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}