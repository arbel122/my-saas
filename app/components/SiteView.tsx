'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import ReviewsSection from './ReviewsSection';
import BookingModal from './BookingModal';
import CatalogSection from './CatalogSection';
import GallerySection from './GallerySection';
import StoriesSection, { cleanStories } from './StoriesSection';
import MyAppointmentsModal from './MyAppointmentsModal';
import '../site.css';
import { CalendarIcon, ClockIcon, PhoneIcon, PinIcon, WhatsappIcon } from './SiteIcons';
import { accentOnDark, accessibleColor } from '../utils/color';
import { SITE_BODY_FONT, aboutStyleOf, heroLayoutOf, sectionTint, servicesStyleOf, siteLook, siteModeOf } from '../utils/site-theme';
import { getVisitSource, trackSiteEvent } from '../utils/source';
import type { StaffCatalog } from '../utils/staff';
import { SiteLangContext } from './SiteLangContext';
import { apptTextIn, contentInLang, dirOf, siteLangOf, siteLangsOf, tr, translationOf, type SiteLang, type SiteTranslation } from '../utils/site-lang';
import { formatSchedule, getSchedule } from '../utils/schedule';
import { sizedImage } from '../utils/hero-image';

type Props = {
  siteData: any;
  siteId: string;
  /** בעל האתר רואה אתר שעוד לא פורסם */
  isPreview?: boolean;
  /** אתר דוגמה מדף הבית: אין שמירה אמיתית, והפעולות מציגות הסבר */
  demo?: boolean;
  /** פתיחה אוטומטית של "התורים שלי" (קישור אישי מלקוח) */
  openMyAppointments?: boolean;
  /** מוצרים שמטפלים בצוות מוכרים, מוצגים על שמם */
  staffCatalogs?: StaffCatalog[];
};

const DEMO_REVIEWS = [
  { name: 'מיכל ל.', rating: 5, comment: 'שירות מעולה ויחס אישי. ממליצה בחום!' },
  { name: 'דנה כ.', rating: 5, comment: 'הכול היה מדויק ובזמן, בטוח אחזור.' },
  { name: 'יוסי א.', rating: 4, comment: 'מקצועי ואדיב, מאוד מרוצה מהתוצאה.' },
];
const DEMO_REVIEWS_EN = [
  { name: 'Michal L.', rating: 5, comment: 'Excellent service and a personal touch. Highly recommended!' },
  { name: 'Dana K.', rating: 5, comment: 'Everything was precise and on time. I will definitely be back.' },
  { name: 'Yossi A.', rating: 4, comment: 'Professional and kind, very happy with the result.' },
];

// התצוגה של אתר עסק, משותפת לאתר האמיתי (/site/[id]) ולאתרי הדוגמה (/demo/[slug]).
// הבחירה של הגולש בכפתור עברית/English נזכרת בדפדפן
const LANG_KEY = 'opnyx-site-lang';

export default function SiteView({ siteData: rawSiteData, siteId, isPreview = false, demo = false, openMyAppointments = false, staffCatalogs = [] }: Props) {
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [selectedService, setSelectedService] = useState('');
  const [isMyAppointmentsOpen, setIsMyAppointmentsOpen] = useState(openMyAppointments);
  const [showDemoNotice, setShowDemoNotice] = useState(false);

  // שפת התצוגה: הראשית, או השנייה אם לאתר יש כפתור עברית/English והגולש בחר בה
  // תרגום שהגיע עכשיו מהשרת (אם לאתר לא היה תרגום שמור), מתווסף לתוכן
  const [fetchedTranslation, setFetchedTranslation] = useState<SiteTranslation | null>(null);
  const [translating, setTranslating] = useState(false);
  const contentWithTr = useMemo(() => (fetchedTranslation && !translationOf(rawSiteData) ? { ...rawSiteData, translation: fetchedTranslation } : rawSiteData), [rawSiteData, fetchedTranslation]);
  const langs = siteLangsOf(contentWithTr);
  const mainLang = siteLangOf(rawSiteData);
  const otherLang: SiteLang = mainLang === 'he' ? 'en' : 'he';
  const [chosenLang, setChosenLang] = useState<SiteLang | null>(null);
  const lang: SiteLang = chosenLang && langs.includes(chosenLang) ? chosenLang : langs[0];
  const siteData = useMemo(() => contentInLang(contentWithTr, lang), [contentWithTr, lang]);
  // הכפתור מופיע כשיש תרגום, או באתר אמיתי שפורסם (ואז התרגום נוצר בלחיצה), אלא אם בעל העסק הסתיר אותו
  const canTranslate = !!siteId && !demo && !isPreview && rawSiteData?.hideLangSwitch !== true;
  const hasLangSwitch = langs.length > 1 || canTranslate;

  // מביא את התרגום מהשרת (שם הוא נוצר פעם אחת ונשמר). מחזיר true אם הצליח.
  const loadTranslation = async () => {
    if (langs.length > 1) return true;
    if (!canTranslate || !siteId) return false;
    setTranslating(true);
    try {
      const res = await fetch(`/api/sites/${encodeURIComponent(siteId)}/translate?lang=${otherLang}`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.translation) throw new Error(data.error || '');
      setFetchedTranslation(data.translation);
      return true;
    } catch (err) {
      alert((err instanceof Error && err.message) || tr(otherLang, 'התרגום לא הצליח כרגע. נסו שוב בעוד רגע.', 'The translation is not available right now. Please try again in a moment.'));
      return false;
    } finally {
      setTranslating(false);
    }
  };

  // בכניסה: השפה הראשית, אלא אם הגולש כבר בחר בעבר שפה אחרת בכפתור
  useEffect(() => {
    if (!hasLangSwitch) return;
    let saved: string | null = null;
    try { saved = localStorage.getItem(LANG_KEY); } catch {}
    if (saved !== otherLang) return;
    // הגולש בחר בעבר בשפה השנייה: מציגים אותה (ואם צריך, מביאים את התרגום)
    loadTranslation().then((ok) => { if (ok) setChosenLang(saved as SiteLang); });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- פעם אחת, אחרי הטעינה
  }, [hasLangSwitch]);
  const switchLang = async () => {
    const next: SiteLang = lang === 'he' ? 'en' : 'he';
    if (next !== mainLang && !(await loadTranslation())) return;
    setChosenLang(next);
    try { localStorage.setItem(LANG_KEY, next); } catch {}
  };

  const bookingEnabled = siteData.bookingEnabled !== false;
  const theme = accessibleColor(siteData.themeColor);
  const look = siteLook(siteData);
  const mode = siteModeOf(siteData);
  const heroKind = heroLayoutOf(siteData);
  const fullHero = heroKind === 'full';
  const splitHero = heroKind === 'split';
  const heroImage = siteData.generatedImageUrl || `https://image.pollinations.ai/prompt/${siteData.imageKeywords || 'modern business'}?width=${splitHero ? '1200&height=1500' : '1920&height=1080'}&nologo=true`;
  const tint = sectionTint(theme, look.tint, mode);
  // צבע המותג כטקסט (מחירים): במצב כהה מבהירים אותו כדי שיהיה קריא
  const accentText = mode === 'dark' ? accentOnDark(siteData.themeColor) : theme;
  const waDigits = (siteData.contactPhone || '').replace(/\D/g, '');
  const waLink = !demo && waDigits ? `https://wa.me/${waDigits.startsWith('0') ? `972${waDigits.slice(1)}` : waDigits}` : '';
  const isPhysical = siteData.businessType === 'physical';
  const centered = look.heroAlign === 'center';
  const t = (he: string, en: string) => tr(lang, he, en);
  const dir = dirOf(lang);
  // יישור הטקסט בצד שבו מתחילים לקרוא
  const startAlign = lang === 'en' ? 'text-left' : 'text-right';
  // השעות נכתבות מהיומן בשפת התצוגה, כדי שימי השבוע יהיו בשפה הנכונה
  const workingHours = siteData.schedule ? formatSchedule(getSchedule(siteData), lang) : siteData.workingHours;

  // קובעים את מקור ההגעה בכניסה (לפני שהכתובת משתנה), ורושמים לחיצות על וואטסאפ וטלפון
  useEffect(() => {
    if (!demo) getVisitSource();
  }, [demo]);
  // מסמנים את השפה על <html>: כך גם פס העוגיות ותפריט הנגישות יוצגו באנגלית, וקוראי מסך יקראו נכון
  useEffect(() => {
    const root = document.documentElement;
    const before = root.getAttribute('lang');
    root.setAttribute('data-site-lang', lang);
    root.setAttribute('lang', lang);
    return () => {
      root.removeAttribute('data-site-lang');
      if (before) root.setAttribute('lang', before);
    };
  }, [lang]);
  const track = (type: 'whatsapp' | 'phone') => {
    if (!demo && !isPreview) trackSiteEvent(siteId, type);
  };

  const scrollToContact = () => {
    document.getElementById('contact-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  const openBookingModal = (serviceName = '') => {
    if (demo) {
      setShowDemoNotice(true);
      return;
    }
    setSelectedService(serviceName);
    setIsBookingModalOpen(true);
  };

  const openMyAppointmentsModal = () => {
    if (demo) {
      setShowDemoNotice(true);
      return;
    }
    setIsMyAppointmentsOpen(true);
  };

  return (
    <SiteLangContext.Provider value={lang}>
    <div dir={dir} lang={lang} data-site-mode={mode} data-hero={heroKind} data-services={servicesStyleOf(siteData)} data-about={aboutStyleOf(siteData)} className={`site-scope min-h-screen bg-white relative ${SITE_BODY_FONT}`}>
      {demo && (
        <div className="bg-gray-900 text-white px-4 py-3 flex flex-wrap items-center justify-center gap-3 text-sm font-bold">
          <span>זהו אתר דוגמה שנוצר ב-Opnyx.</span>
          <Link href="/create" className="bg-white text-gray-900 px-4 py-1.5 rounded-full hover:bg-gray-100">צור אתר כזה לעסק שלך</Link>
          <Link href="/#templates" className="text-gray-300 underline">חזרה לדוגמאות</Link>
        </div>
      )}

      {isPreview && (
        <div className="bg-orange-500 text-white px-4 py-3 flex flex-wrap items-center justify-center gap-3 text-sm font-bold sticky top-0 z-[300]">
          <span>תצוגה מקדימה: האתר עדיין לא פורסם, ורק אתה רואה אותו. אי אפשר לקבוע בו תורים.</span>
          <a href="/checkout" className="bg-white text-orange-600 px-4 py-1.5 rounded-full hover:bg-orange-50">פרסם את האתר</a>
        </div>
      )}

      {showDemoNotice && (
        <div className="fixed inset-0 z-[400] flex items-center justify-center p-4" dir="rtl">
          <div className="absolute inset-0 bg-black/60" onClick={() => setShowDemoNotice(false)} />
          <div className="relative bg-white rounded-3xl shadow-2xl max-w-md w-full p-8 text-center">
            <h2 className="text-2xl font-black text-gray-900 mb-2">זו רק דוגמה</h2>
            <p className="text-gray-600 mb-6">
              באתר אמיתי כאן הלקוחות בוחרים שעה פנויה מהיומן שלך וקובעים תור, והכול מגיע אליך לדשבורד ולוואטסאפ.
            </p>
            <Link href="/create" className="block w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold mb-3">
              צור אתר כזה לעסק שלך
            </Link>
            <button onClick={() => setShowDemoNotice(false)} className="text-gray-500 text-sm underline">
              המשך לראות את הדוגמה
            </button>
          </div>
        </div>
      )}

      {!demo && isMyAppointmentsOpen && bookingEnabled && (
        <MyAppointmentsModal
          siteId={siteId}
          businessName={siteData.businessName}
          contactPhone={siteData.contactPhone}
          themeColor={theme}
          localize={(text: string) => apptTextIn(text, rawSiteData, lang)}
          onClose={() => setIsMyAppointmentsOpen(false)}
        />
      )}

      {!demo && isBookingModalOpen && bookingEnabled && (
        <BookingModal
          siteId={siteId}
          businessName={siteData.businessName}
          services={siteData.services || []}
          themeColor={theme}
          title={siteData.bookingTitle}
          text={siteData.bookingText}
          contactPhone={siteData.contactPhone}
          initialService={selectedService}
          onClose={() => setIsBookingModalOpen(false)}
        />
      )}

      <div className="relative">
      {/* -------------------- תפריט ניווט -------------------- */}
      {/* בפתיחה על כל המסך התפריט שקוף ויושב על התמונה; אחרת הוא פס דביק בראש הדף */}
      <header className={fullHero
        ? 'absolute inset-x-0 top-0 z-[100] py-4 px-5 md:px-10 flex justify-between items-center bg-gradient-to-b from-black/65 to-transparent'
        : 'bg-white/95 backdrop-blur border-b border-gray-200 py-3.5 px-5 md:px-8 flex justify-between items-center sticky top-0 z-[100]'}>
        <h1 className={`${look.heading} min-w-0 !text-lg md:!text-2xl leading-tight ${fullHero ? '!text-white' : 'text-gray-900'}`}>{siteData.businessName || t('שם העסק', 'Business name')}</h1>

        <div className="flex shrink-0 items-center gap-1 md:gap-3">
          {hasLangSwitch && (
            <button
              type="button"
              onClick={switchLang}
              disabled={translating}
              aria-busy={translating}
              lang={lang === 'he' ? 'en' : 'he'}
              aria-label={lang === 'he' ? 'Switch to English' : 'מעבר לעברית'}
              className={`whitespace-nowrap text-xs md:text-sm font-bold px-3 py-2 rounded-full border transition-colors ${fullHero ? 'border-white/50 text-white hover:bg-white/15' : 'border-gray-300 text-gray-700 hover:bg-gray-100'}`}
            >
              {translating ? (lang === 'he' ? 'Translating...' : 'מתרגם...') : lang === 'he' ? 'English' : 'עברית'}
            </button>
          )}
          {bookingEnabled && (
            <button onClick={openMyAppointmentsModal} className={`whitespace-nowrap text-sm font-medium px-2 md:px-3 py-2.5 transition-colors ${fullHero ? 'text-white/85 hover:text-white' : 'text-gray-600 hover:text-gray-900'}`}>
              {t('התורים שלי', 'My appointments')}
            </button>
          )}
          {bookingEnabled && (
            <button onClick={() => openBookingModal()} className={`hidden md:inline-flex items-center gap-2 text-white px-5 py-2.5 font-bold text-sm ${look.button}`} style={{ backgroundColor: theme }}>
              <CalendarIcon className="w-4 h-4" /> {t('קביעת תור', 'Book now')}
            </button>
          )}
          {/* בטלפון יש "דברו איתנו" בפתיחה ופס פעולות בתחתית, אז כאן אין מקום לכפתור הזה */}
          <button onClick={scrollToContact} className={`hidden md:inline-flex whitespace-nowrap px-5 py-2.5 font-bold text-sm border ${fullHero ? 'border-white/60 text-white hover:bg-white/10' : 'border-gray-300 text-gray-800 hover:bg-gray-50'} ${look.button}`}>
            {t('צור קשר', 'Contact')}
          </button>
        </div>
      </header>

      {/* -------------------- פתיחה -------------------- */}
      {splitHero ? (
        // פתיחה מפוצלת: טקסט בצד אחד ותמונה גבוהה בצד השני (בנייד: התמונה למעלה)
        <div className="pt-8 md:pt-14 pb-14 px-4 max-w-6xl mx-auto grid md:grid-cols-2 gap-8 md:gap-14 items-center">
          <div className={`order-2 md:order-1 flex flex-col ${centered ? 'items-center text-center' : `items-start ${startAlign}`}`}>
            <h2 className={`${look.heading} text-4xl md:text-6xl text-gray-900 leading-[1.05] !mt-0 !mb-0`}>{siteData.heroTitle}</h2>
            <p className="text-lg md:text-xl mt-5 text-gray-600 max-w-xl leading-relaxed !mb-0">{siteData.heroSubtitle}</p>
            <div className={`mt-8 flex flex-wrap gap-3 ${centered ? 'justify-center' : ''}`}>
              {bookingEnabled && (
                <button onClick={() => openBookingModal()} className={`px-7 py-3.5 font-bold text-white ${look.button}`} style={{ backgroundColor: theme }}>
                  {t('קביעת תור', 'Book now')}
                </button>
              )}
              <button onClick={scrollToContact} className={`px-7 py-3.5 font-bold border border-gray-300 text-gray-800 hover:bg-gray-50 ${look.button}`}>
                {t('דברו איתנו', 'Get in touch')}
              </button>
            </div>
          </div>
          <div className={`order-1 md:order-2 relative w-full aspect-[4/3] md:aspect-[4/5] overflow-hidden bg-gray-100 ${look.hero}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <picture>
              <source media="(max-width: 767px)" srcSet={sizedImage(heroImage, 1000, 750)} />
              <img src={sizedImage(heroImage, 1200, 1500)} alt={t('תמונת העסק', 'The business')} className="absolute inset-0 w-full h-full object-cover" />
            </picture>
          </div>
        </div>
      ) : (
      <div className={fullHero ? '' : 'pt-6 pb-14 px-4 max-w-6xl mx-auto'}>
        <div className={`relative w-full overflow-hidden bg-gray-900 flex flex-col justify-end ${fullHero ? 'h-[88svh] min-h-[560px] max-h-[920px]' : `h-[420px] md:h-[560px] ${look.hero}`}`}>
          <picture>
            {/* בטלפון: תמונה עומדת שנחתכה מראש ובחדות מלאה */}
            <source media="(max-width: 767px)" srcSet={fullHero ? sizedImage(heroImage, 900, 1700) : sizedImage(heroImage, 900, 1100)} />
            <img src={sizedImage(heroImage, 2000)} alt={t('תמונת רקע', 'Background')} className="absolute inset-0 w-full h-full object-cover" />
          </picture>
          <div className={`absolute inset-0 ${centered ? 'bg-gradient-to-t from-black/75 via-black/25 to-black/5' : (lang === 'en' ? 'bg-gradient-to-r' : 'bg-gradient-to-l') + ' from-black/75 via-black/40 to-black/10'}`} />
          <div className={`relative z-10 w-full flex flex-col ${fullHero ? 'max-w-6xl mx-auto px-5 md:px-10 pt-28 pb-16 md:pb-24' : 'max-w-3xl p-6 md:p-12'} ${centered ? 'items-center text-center mx-auto' : `items-start ${startAlign}`}`}>
            <h2 className={`${look.heading} ${fullHero ? 'text-5xl md:text-7xl max-w-4xl' : 'text-4xl md:text-6xl'} text-white leading-[1.05] !mt-0 !mb-0`}>{siteData.heroTitle}</h2>
            <p className="text-lg md:text-xl mt-5 text-white/90 max-w-xl leading-relaxed !mb-0">{siteData.heroSubtitle}</p>
            <div className={`mt-8 flex flex-wrap gap-3 ${centered ? 'justify-center' : ''}`}>
              {bookingEnabled && (
                <button onClick={() => openBookingModal()} className={`px-7 py-3.5 font-bold text-white ${look.button}`} style={{ backgroundColor: theme }}>
                  {t('קביעת תור', 'Book now')}
                </button>
              )}
              <button onClick={scrollToContact} className={`px-7 py-3.5 font-bold text-white border border-white/70 hover:bg-white/10 ${look.button}`}>
                {t('דברו איתנו', 'Get in touch')}
              </button>
            </div>
          </div>
        </div>
      </div>
      )}
      </div>

      {/* -------------------- סטוריז -------------------- */}
      <StoriesSection stories={cleanStories(siteData.stories)} themeColor={theme} />

      {/* -------------------- על העסק -------------------- */}
      <section className="py-14 md:py-20 px-4" style={{ backgroundColor: tint }}>
        <div className="site-about max-w-5xl mx-auto grid md:grid-cols-5 gap-10 md:gap-14 items-start">
          <div className="site-about-text md:col-span-3">
            <h2 className={`${look.heading} text-4xl md:text-5xl text-gray-900 !mt-0 !mb-5`}>{t('על העסק', 'About us')}</h2>
            <p className="text-lg text-gray-700 leading-8 whitespace-pre-wrap !mb-0">{siteData.aboutText}</p>
          </div>
          <div className={`site-about-info md:col-span-2 bg-white border border-gray-200 p-6 space-y-5 ${look.card}`}>
            {workingHours && (
              <div className="flex gap-3">
                <ClockIcon className="w-5 h-5 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-gray-900 !mb-0.5">{t('שעות פעילות', 'Opening hours')}</p>
                  <p className="text-gray-600 text-sm !mb-0">{workingHours}</p>
                </div>
              </div>
            )}
            {siteData.location && (
              <div className="flex gap-3">
                <PinIcon className="w-5 h-5 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-gray-900 !mb-0.5">{isPhysical ? t('כתובת', 'Address') : t('אזורי שירות', 'Service areas')}</p>
                  <p className="text-gray-600 text-sm !mb-2">{siteData.location}</p>
                  {isPhysical && (
                    <div className="flex flex-wrap gap-2">
                      <a href={`https://waze.com/ul?q=${encodeURIComponent(siteData.location)}`} target="_blank" rel="noopener noreferrer" className="text-xs font-bold border border-gray-300 text-gray-700 hover:bg-gray-50 px-3 py-1.5 rounded-full">Waze</a>
                      <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(siteData.location)}`} target="_blank" rel="noopener noreferrer" className="text-xs font-bold border border-gray-300 text-gray-700 hover:bg-gray-50 px-3 py-1.5 rounded-full">Google Maps</a>
                    </div>
                  )}
                </div>
              </div>
            )}
            {siteData.contactPhone && !demo && (
              <div className="flex gap-3">
                <PhoneIcon className="w-5 h-5 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-gray-900 !mb-0.5">{t('טלפון', 'Phone')}</p>
                  <a href={`tel:${siteData.contactPhone}`} onClick={() => track('phone')} dir="ltr" className="text-gray-600 text-sm hover:underline">{siteData.contactPhone}</a>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* -------------------- שירותים -------------------- */}
      {siteData.showServices !== false && (
        <section className="py-16 md:py-28 px-4 bg-white">
          <div className="site-services max-w-6xl mx-auto grid md:grid-cols-12 gap-10 md:gap-16 items-start">
            <div className="site-services-head md:col-span-4">
              <h2 className={`${look.heading} text-4xl md:text-5xl text-gray-900 !mt-0 !mb-0 md:sticky md:top-28`}>{t('השירותים והמחירון', 'Services and prices')}</h2>
            </div>
            <ul className="site-services-list md:col-span-8 divide-y divide-gray-200 border-y border-gray-200">
              {siteData.services?.map((service: any, index: number) => (
                <li key={index} className="site-service py-7 flex gap-5 md:gap-7 items-start">
                  {service.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={service.image} alt={service.name} loading="lazy" className={`site-service-img w-24 h-24 md:w-36 md:h-36 object-cover shrink-0 ${look.card}`} />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline justify-between gap-4">
                      <h3 className={`${look.heading} text-xl md:text-2xl text-gray-900 !m-0`}>{service.name}</h3>
                      <span className="text-xl md:text-2xl font-extrabold whitespace-nowrap" style={{ color: accentText }}>{service.price}</span>
                    </div>
                    <p className="text-gray-600 text-[15px] md:text-base leading-relaxed whitespace-pre-wrap !mt-2 !mb-0">{service.description}</p>
                    {bookingEnabled && (
                      <div className="mt-4 flex items-center justify-between gap-3">
                        <span className="text-sm text-gray-500 flex items-center gap-1.5"><ClockIcon className="w-4 h-4" />{service.duration || t('60 דקות', '60 minutes')}</span>
                        <button onClick={() => openBookingModal(service.bookingName ?? service.name)} className={`px-5 py-2.5 font-bold text-sm text-white ${look.button}`} style={{ backgroundColor: theme }}>
                          {t('קבעו תור', 'Book')}
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <GallerySection
        images={Array.isArray(siteData.gallery) ? siteData.gallery : []}
        headingClass={look.heading}
        cardClass={look.card}
        buttonClass={look.button}
        themeColor={theme}
      />

      <CatalogSection
        catalog={siteData.catalog}
        themeColor={theme}
        phone={siteData.contactPhone}
        businessName={siteData.businessName}
        headingClass={look.heading}
        cardClass={look.card}
        buttonClass={look.button}
        background={tint}
        onWhatsapp={() => track('whatsapp')}
      />

      {staffCatalogs.map((member) => (
        <CatalogSection
          key={member.id}
          catalog={member.catalog}
          themeColor={theme}
          phone={siteData.contactPhone}
          businessName={siteData.businessName}
          title={t(`המוצרים של ${member.name}`, `${member.name}'s products`)}
          contextName={member.name}
          headingClass={look.heading}
          cardClass={look.card}
          buttonClass={look.button}
          background={tint}
          onWhatsapp={() => track('whatsapp')}
        />
      ))}

      {bookingEnabled && (
        <div className="py-10 px-4 text-center bg-white border-t border-gray-100">
          <p className="text-gray-600 mb-3 !mb-3">{t('כבר קבעתם תור אצלנו? אפשר לבטל לפני התור, ולכתוב ביקורת אחריו.', 'Already booked with us? You can cancel before your appointment and leave a review after it.')}</p>
          <button
            onClick={openMyAppointmentsModal}
            className={`px-7 py-3 font-bold text-white hover:opacity-90 ${look.button}`}
            style={{ backgroundColor: theme }}
          >
            {t('התורים שלי: ביטול וביקורת', 'My appointments: cancel and review')}
          </button>
        </div>
      )}

      {/* -------------------- ביקורות -------------------- */}
      {demo ? (
        <section className="py-14 px-4 border-t" style={{ backgroundColor: tint }}>
          <div className="max-w-5xl mx-auto">
            <h2 className={`${look.heading} text-3xl text-gray-900 !mt-0 !mb-8 ${centered ? 'text-center' : ''}`}>{t('מה הלקוחות אומרים', 'What our customers say')}</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-x-10">
              {(lang === 'en' ? DEMO_REVIEWS_EN : DEMO_REVIEWS).map((r) => (
                <div key={r.name} className={`border-t border-gray-300 py-6 ${startAlign}`}>
                  <div className="text-amber-500 text-lg mb-2" aria-label={t(`${r.rating} כוכבים`, `${r.rating} stars`)}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</div>
                  <p className="text-gray-700 mb-3">{r.comment}</p>
                  <p className="text-sm font-bold text-gray-500 !mb-0">{r.name}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : (
        <ReviewsSection siteId={siteId} headingClass={look.heading} cardClass={look.card} background={tint} googleReviewUrl={siteData.googleReviewUrl} />
      )}

      {/* -------------------- צור קשר -------------------- */}
      <section id="contact-section" className="py-16 md:py-24 px-4 bg-gray-900 text-white">
        <div className={`max-w-3xl mx-auto ${centered ? 'text-center' : ''}`}>
          <h2 className={`${look.heading} text-4xl md:text-5xl !text-white !mt-0 !mb-4`}>{t('דברו איתנו', 'Get in touch')}</h2>
          <p className="text-gray-300 text-lg !mb-8">{siteData.contactText || t('נשמח לשמוע מכם.', 'We would love to hear from you.')}</p>
          <div className={`flex flex-col sm:flex-row gap-3 ${centered ? 'justify-center' : ''}`}>
            <a
              href={waLink || '#'}
              target={waLink ? '_blank' : '_self'}
              rel="noopener noreferrer"
              onClick={demo ? (e) => { e.preventDefault(); setShowDemoNotice(true); } : () => track('whatsapp')}
              className={`inline-flex items-center justify-center gap-2.5 bg-[#15803d] hover:bg-[#166534] text-white px-8 py-4 font-bold text-lg ${look.button}`}
            >
              <WhatsappIcon className="w-5 h-5" /> {t('וואטסאפ לבעל העסק', 'WhatsApp us')}
            </a>
            {siteData.contactPhone && !demo && (
              <a href={`tel:${siteData.contactPhone}`} onClick={() => track('phone')} className={`inline-flex items-center justify-center gap-2.5 border border-white/40 hover:bg-white/10 text-white px-8 py-4 font-bold text-lg ${look.button}`}>
                <PhoneIcon className="w-5 h-5" /> {t('התקשרו', 'Call us')}
              </a>
            )}
          </div>
        </div>
      </section>

      <footer className="pt-6 pb-28 md:pb-10 px-4 text-center text-xs text-gray-500 border-t border-gray-100 bg-white">
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <Link href="/privacy" className="underline hover:text-gray-800 py-1">{t('מדיניות פרטיות', 'Privacy policy')}</Link>
          <Link href="/terms" className="underline hover:text-gray-800 py-1">{t('תקנון', 'Terms')}</Link>
          {/* באתר שפורסם: הצהרת הנגישות של העסק עצמו (עם הטלפון והנגישות הפיזית שלו) */}
          <Link href={typeof rawSiteData?.slug === 'string' && rawSiteData.slug && !demo && !isPreview ? `/b/${encodeURIComponent(rawSiteData.slug)}/accessibility` : '/accessibility'} className="underline hover:text-gray-800 py-1">{t('הצהרת נגישות', 'Accessibility')}</Link>
          <span>{t('נבנה ב-', 'Built with ')}<Link href="/" className="underline hover:text-gray-800">Opnyx</Link></span>
        </div>
      </footer>

      {/* -------------------- סרגל פעולה צמוד בנייד -------------------- */}
      {(bookingEnabled || waLink) && (
        <div className="site-mobile-bar md:hidden fixed bottom-0 inset-x-0 z-[150] bg-white/95 backdrop-blur border-t border-gray-200 p-3 flex gap-3">
          {bookingEnabled && (
            <button onClick={() => openBookingModal()} className={`flex-1 py-3 font-bold text-white flex items-center justify-center gap-2 ${look.button}`} style={{ backgroundColor: theme }}>
              <CalendarIcon className="w-4 h-4" /> {t('קביעת תור', 'Book now')}
            </button>
          )}
          {waLink && (
            <a href={waLink} onClick={() => track('whatsapp')} target="_blank" rel="noopener noreferrer" className={`flex-1 py-3 font-bold text-white bg-[#15803d] flex items-center justify-center gap-2 ${look.button}`}>
              <WhatsappIcon className="w-4 h-4" /> {t('וואטסאפ', 'WhatsApp')}
            </a>
          )}
        </div>
      )}
    </div>
    </SiteLangContext.Provider>
  );
}
