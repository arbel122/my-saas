'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import '../ui.css';
import { homeBodyFont } from '../fonts';
import { useUiT } from '../components/SiteLangContext';
import LangSwitch from '../components/LangSwitch';

// הטקסטים של דף המחירים בשתי השפות (כפתור עברית/English)
function priceTexts(t: (he: string, en: string) => string) {
  const PRO_FEATURES: Array<{ title: string; text: string }> = [
    { title: t('האתר באוויר, עם כתובת קריאה', 'Your site live, with a readable address'), text: t('כתובת קצרה לפי שם העסק והעיר, לשליחה ללקוחות, לביו באינסטגרם ולסטטוס בוואטסאפ.', 'A short address based on the business name and city, to send to customers, put in your Instagram bio and WhatsApp status.') },
    { title: t('קביעת תורים אונליין', 'Online booking'), text: t('לקוחות קובעים לבד לפי השעות והחופשות שלכם, בלי כפל תורים. התור נשמר גם בחשבון הלקוח.', 'Customers book on their own based on your hours and days off, with no double bookings. The booking is also saved in the customer account.') },
    { title: t('צוות ויומן לכל עובד', 'Staff, with a calendar for each'), text: t('מזמינים עובדים בקישור, ולכל אחד יומן, שירותים ומוצרים משלו.', 'Invite staff with a link, each with their own calendar, services and products.') },
    { title: t('ביקורות מלקוחות אמיתיים', 'Reviews from real customers'), text: t('לקוחות שהגיעו לתור מדרגים אותו מהחשבון שלהם, ואתם יכולים להסתיר ביקורת פוגענית.', 'Customers who came to an appointment rate it from their account, and you can hide an abusive review.') },
    { title: t('קטלוג מוצרים ושירותים', 'Product and service catalog'), text: t('תמונות, מחירים, ואשף AI שבונה את רשימת השירותים והמוצרים מכמה שאלות קצרות.', 'Photos, prices, and an AI wizard that builds your service and product list from a few short questions.') },
    { title: t('תזכורות ללקוחות בוואטסאפ', 'WhatsApp reminders for customers'), text: t('לחיצה אחת פותחת הודעת תזכורת מוכנה, כדי שפחות לקוחות ישכחו להגיע.', 'One tap opens a ready reminder message, so fewer customers forget to come.') },
    { title: t('מוכן לגוגל', 'Ready for Google'), text: t('כותרות עם התחום והעיר, סימון לגוגל ומפת אתר, כדי שיהיה קל למצוא אתכם.', 'Titles with your trade and city, Google markup and a sitemap, so you are easy to find.') },
    { title: t('כפתור וואטסאפ וסטטיסטיקות צפיות', 'WhatsApp button and visit stats'), text: t('לקוחות פונים אליכם ישירות, ואתם רואים כמה אנשים ביקרו בכל אתר.', 'Customers contact you directly, and you see how many people visited each site.') },
    { title: t('תמיכה בוואטסאפ', 'WhatsApp support'), text: t('שואלים ומקבלים עזרה מאיתנו עם האתר.', 'Ask us and get help with your site.') },
  ];

  const FREE_ON = [
    t('יצירת אתר בעזרת AI בכמה שניות', 'Create a site with AI in seconds'),
    t('עריכת טקסטים, מחירים, צבעים ושעות פעילות', 'Edit texts, prices, colors and opening hours'),
    t('שמירת האתר כטיוטה, בלי הגבלת זמן', 'Keep the site as a draft, with no time limit'),
  ];
  const FREE_OFF = [
    t('האתר לא גלוי ללקוחות ולא באוויר', 'The site is not visible to customers and not live'),
    t('בלי קביעת תורים, ביקורות וסטטיסטיקות', 'No booking, reviews or stats'),
  ];

  const FAQ: Array<{ q: string; a: string }> = [
    { q: t('צריך לשלם כדי לנסות?', 'Do I need to pay to try it?'), a: t('לא. אפשר ליצור ולערוך את האתר בחינם. תשלום נדרש רק כשמפרסמים.', 'No. You can create and edit the site for free. Payment is needed only when you publish.') },
    { q: t('אפשר לבטל?', 'Can I cancel?'), a: t('כן, בכל רגע, מהדשבורד או מחשבון ה-PayPal. האתר נשאר באוויר עד סוף התקופה ששולמה.', 'Yes, any time, from the dashboard or your PayPal account. The site stays live until the end of the paid period.') },
    { q: t('מה קורה לאתר אחרי ביטול?', 'What happens to the site after I cancel?'), a: t('הוא יורד מהאוויר, אבל האתר והנתונים שלכם נשמרים. אפשר לחדש את המנוי ולהעלות אותו שוב.', 'It goes offline, but your site and data are kept. You can renew the plan and put it back online.') },
    { q: t('איך משלמים?', 'How do I pay?'), a: t('בתשלום מאובטח דרך PayPal, 29 ₪ בחודש.', 'Securely through PayPal, 29 ₪ a month.') },
  ];

  return { PRO_FEATURES, FREE_ON, FREE_OFF, FAQ };
}

function Check() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4.5 12.5l5 5 10-11" />
    </svg>
  );
}
function Dash() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 12h12" />
    </svg>
  );
}

export default function PricingPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const t = useUiT();
  const { PRO_FEATURES, FREE_ON, FREE_OFF, FAQ } = priceTexts(t);

  const handleUpgrade = () => {
    setIsLoading(true);
    router.push('/checkout');
  };

  return (
    <div dir={t.dir} lang={t.lang} className={`ui green price ${homeBodyFont.variable}`}>
      <div className="price-wrap">
        <nav className="price-top" aria-label={t('ניווט', 'Navigation')} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button type="button" onClick={() => router.push('/dashboard')} className="ui-link">
            {t('חזרה לדשבורד', 'Back to dashboard')}
          </button>
          <LangSwitch />
        </nav>

        <header className="price-head">
          <h1>
            {t('שדרג את העסק שלך ל-', 'Upgrade your business to ')}<em>Pro</em>
          </h1>
          <p>{t('אתר שמקבל תורים, ביקורות ופניות במקום אחד, ב-29 ₪ בלבד לחודש.', 'A site that takes bookings, reviews and messages in one place, for just 29 ₪ a month.')}</p>
          <p className="price-roi">{t('אם תור אחד אצלכם שווה יותר מ-29 ₪, מספיק תור אחד נוסף בחודש שמגיע דרך האתר כדי שהמנוי ישתלם.', 'If one appointment is worth more than 29 ₪ to you, one extra booking a month through the site pays for the plan.')}</p>
        </header>

        <div className="price-plans">
          <section className="price-plan" aria-labelledby="plan-free">
            <h2 id="plan-free">{t('מסלול בסיסי', 'Basic plan')}</h2>
            <p className="price-plan-note">{t('לבנות, לערוך ולראות איך האתר ייראה', 'Build, edit and see how the site will look')}</p>
            <p className="price-num">
              0<span className="cur">₪</span><small>{t('לחודש', 'a month')}</small>
            </p>
            <ul className="price-list">
              {FREE_ON.map((item) => (
                <li key={item}>
                  <Check />
                  <b>{item}</b>
                </li>
              ))}
            </ul>
            <ul className="price-list price-list--off" style={{ marginTop: '-0.6rem' }}>
              {FREE_OFF.map((item) => (
                <li key={item}>
                  <Dash />
                  <b style={{ fontWeight: 500 }}>{item}</b>
                </li>
              ))}
            </ul>
            <button type="button" disabled className="ui-btn ui-btn--quiet ui-btn--block">
              {t('המסלול הנוכחי שלך', 'Your current plan')}
            </button>
          </section>

          <section className="price-plan price-plan--pro" aria-labelledby="plan-pro">
            <span className="price-plan-best">{t('הכי משתלם', 'Best value')}</span>
            <h2 id="plan-pro">{t('מסלול Pro', 'Pro plan')}</h2>
            <p className="price-plan-note">{t('לבעלי עסקים שרוצים לקוחות', 'For business owners who want customers')}</p>
            <p className="price-num">
              29<span className="cur">₪</span><small>{t('לחודש', 'a month')}</small>
            </p>
            <ul className="price-list">
              {PRO_FEATURES.map((feature) => (
                <li key={feature.title}>
                  <Check />
                  <div>
                    <b>{feature.title}</b>
                    <span>{feature.text}</span>
                  </div>
                </li>
              ))}
            </ul>
            <button type="button" onClick={handleUpgrade} disabled={isLoading} className="ui-btn ui-btn--lg ui-btn--block">
              {isLoading ? t('פותח דף סליקה...', 'Opening checkout...') : t('שדרג עכשיו ל-Pro', 'Upgrade to Pro now')}
            </button>
            <p className="price-fine">{t('ביטול בכל רגע, בלי התחייבות.', 'Cancel any time, no commitment.')}</p>
          </section>
        </div>

        <section className="price-faq" aria-labelledby="faq-title">
          <h2 id="faq-title">{t('שאלות נפוצות', 'FAQ')}</h2>
          {FAQ.map((item) => (
            <details key={item.q}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </section>
      </div>
    </div>
  );
}
