'use client';

import { useState, useEffect } from 'react';
import '../consent.css';

export default function AccessibilityAndCookies() {
  const [showCookieBanner, setShowCookieBanner] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [showAccessMenu, setShowAccessMenu] = useState(false);
  // לפי השפה שעל <html>: שפת הממשק של Opnyx, או שפת אתר העסק שמוצג (SiteView מחליף אותה)
  const [en, setEn] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    const read = () => setEn(root.getAttribute('lang') === 'en');
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, { attributes: true, attributeFilter: ['lang'] });
    return () => observer.disconnect();
  }, []);
  const t = (he: string, enText: string) => (en ? enText : he);
  const dir = en ? 'ltr' : 'rtl';

  useEffect(() => {
    const consent = localStorage.getItem('cookieConsent');
    if (!consent) {
      setShowCookieBanner(true);
    }
  }, []);

  const acceptCookies = () => {
    localStorage.setItem('cookieConsent', 'true');
    setShowCookieBanner(false);
  };

  return (
    <div className="consent">
      {/* === באנר קוקיז === */}
      {showCookieBanner && (
        <div className="consent-bar" dir={dir} role="region" aria-label={t('הודעת עוגיות', 'Cookie notice')}>
          {/* רק עוגיות הכרחיות (התחברות, שפה, הגדרות). אין עוגיות פרסום או מעקב, ולכן אין מה לסרב לו */}
          <p>
            {t('האתר משתמש רק בעוגיות (Cookies) ובזיכרון מקומי הכרחיים: להתחברות, לשמירת השפה וההגדרות. אין באתר עוגיות פרסום או מעקב. ', 'This site uses only necessary cookies and local storage: for signing in and saving your language and settings. There are no advertising or tracking cookies. ')}
            <a href="/privacy">{t('מדיניות הפרטיות', 'Privacy policy')}</a>
          </p>
          <button type="button" onClick={acceptCookies} className="consent-ok">
            {t('הבנתי', 'OK')}
          </button>
        </div>
      )}

      {/* === כפתור ותפריט נגישות === */}
      {/* מתחת לחלונות (z-200) כדי שלא יכסה שדות בטפסים, ומעל לכותרת */}
      <div className="consent-access" dir={dir}>
        <button
          type="button"
          onClick={() => setShowAccessMenu(!showAccessMenu)}
          className="consent-fab"
          title={t('תפריט נגישות', 'Accessibility menu')}
          aria-label={t('תפריט נגישות', 'Accessibility menu')}
          aria-expanded={showAccessMenu}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="4.5" r="1.6" />
            <path d="M5 8.5l7 1.5 7-1.5" />
            <path d="M12 10v4.5" />
            <path d="M8.5 20l3.5-5.5 3.5 5.5" />
          </svg>
        </button>

        {showAccessMenu && (
          <div className="consent-menu">
            <h4>{t('התאמות נגישות', 'Accessibility')}</h4>
            <button
              type="button"
              onClick={() => {
                setHighContrast(!highContrast);
                document.documentElement.classList.toggle('invert', !highContrast);
              }}
            >
              {highContrast ? t('ביטול ניגודיות', 'Normal contrast') : t('ניגודיות גבוהה', 'High contrast')}
            </button>
            <button
              type="button"
              onClick={() => {
                setLargeText(!largeText);
                document.documentElement.style.fontSize = !largeText ? '18px' : '16px';
              }}
            >
              {largeText ? t('טקסט רגיל', 'Normal text') : t('הגדלת טקסט', 'Larger text')}
            </button>
            <a href="/accessibility">{t('הצהרת נגישות', 'Accessibility statement')}</a>
          </div>
        )}
      </div>
    </div>
  );
}
