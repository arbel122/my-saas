import type { Viewport } from 'next';
import Link from 'next/link';
import HomeNavActions from '@/app/components/HomeNavActions';
import Logo from '@/app/components/Logo';
import './home.css';
import { homeBodyFont } from './fonts';
import { uiT } from './utils/ui-lang';
import LangSwitch from '@/app/components/LangSwitch';

export const viewport: Viewport = { themeColor: '#03100b', width: 'device-width', initialScale: 1 };

// כל הטקסטים של דף הבית בשתי השפות (כפתור עברית/English)
function homeTexts(t: (he: string, en: string) => string) {
  const SHOPS = [
    {
      href: '/demo/lawyer',
      img: '/home/lawyer.jpg',
      alt: t('אתר הדוגמה של משרד עורכי דין: כותרת בסריף ותמונה כהה', 'Example site of a law firm: a serif heading and a dark photo'),
      title: t('משרד עורכי דין', 'Law firm'),
      text: t('תחומי התמחות ופגישת ייעוץ', 'Practice areas and a consultation'),
    },
    {
      href: '/demo/salon',
      img: '/home/salon.jpg',
      alt: t('אתר הדוגמה של מספרה: כותרת, תמונה וכפתור לקביעת תור', 'Example site of a hair salon: a heading, a photo and a booking button'),
      title: t('מספרה', 'Hair salon'),
      text: t('טיפולים, מחירים וקביעת תור', 'Treatments, prices and booking'),
    },
    {
      href: '/demo/home-services',
      img: '/home/home-services.jpg',
      alt: t('אתר הדוגמה של שיפוצים: כותרת בולטת ותמונת חדר רחצה', 'Example site of a renovation business: a bold heading and a bathroom photo'),
      title: t('שיפוצים', 'Renovations'),
      text: t('עבודות, שירותים ופנייה בוואטסאפ', 'Projects, services and WhatsApp contact'),
    },
  ];

  const STEPS = [
    { title: t('כותבים', 'Write'), text: t('כמה מילים על העסק, השירותים והאזור.', 'A few words about the business, its services and area.') },
    { title: t('מתקנים', 'Adjust'), text: t('משנים טקסטים, מחירים, תמונות וצבע ישר באתר.', 'Change texts, prices, photos and colors right on the site.') },
    { title: t('מפרסמים', 'Publish'), text: t('מקבלים קישור ושולחים ללקוחות בוואטסאפ.', 'Get a link and send it to customers on WhatsApp.') },
  ];

  const GUIDE = [
    {
      title: t('נכנסים וצוללים ישר פנימה', 'Jump right in'),
      text: t('לוחצים על "צרו אתר בחינם". אפשר ליצור ולערוך את האתר בלי לשלם. תשלום נדרש רק ברגע הפרסום.', 'Click "Create a free site". You can create and edit the site without paying. Payment is needed only when you publish.'),
    },
    {
      title: t('מתארים את העסק', 'Describe the business'),
      text: t('כותבים כמה משפטים: מה העסק עושה, אילו שירותים יש ובאיזה אזור. ככל שהתיאור מדויק יותר, האתר יצא טוב יותר.', 'Write a few sentences: what the business does, which services it offers and where. The more precise the description, the better the site.'),
    },
    {
      title: t('עונים על שתי שאלות קצרות', 'Answer two short questions'),
      text: t('האם הלקוחות יכולים לקבוע תור אונליין? האם יש לך מוצרים למכירה? לפי התשובות האתר יכלול יומן תורים, קטלוג מוצרים, או את שניהם.', 'Can customers book online? Do you sell products? Based on your answers, the site gets a booking calendar, a product catalog, or both.'),
    },
    {
      title: t('ה-AI בונה את האתר', 'The AI builds the site'),
      text: t('תוך שניות מקבלים אתר שלם: כותרת, טקסט על העסק, שירותים עם מחירים, תמונות וכפתור וואטסאפ.', 'Within seconds you get a full site: a headline, text about the business, services with prices, photos and a WhatsApp button.'),
    },
    {
      title: t('עורכים ומתאימים', 'Edit and adjust'),
      text: t('משנים טקסטים ומחירים ישירות באתר, בוחרים צבע שמתאים למותג, וקובעים שעות פעילות וימי חופש. כך הלקוחות יראו רק שעות פנויות אמיתיות.', 'Change texts and prices right on the site, pick a color that fits your brand, and set opening hours and days off. Customers then see only real free times.'),
    },
    {
      title: t('מפרסמים ומקבלים קישור', 'Publish and get a link'),
      text: t('המנוי עולה 29 ₪ לחודש בתשלום מאובטח דרך PayPal, ואפשר לבטל בכל רגע. מיד אחרי התשלום האתר באוויר ומקבלים קישור לשלוח ללקוחות, לשים בביו באינסטגרם או בסטטוס בוואטסאפ.', 'The plan costs 29 ₪ a month, paid securely through PayPal, and you can cancel any time. Right after paying, the site is live and you get a link to send to customers, put in your Instagram bio or your WhatsApp status.'),
    },
    {
      title: t('מנהלים מהדשבורד', 'Manage from the dashboard'),
      text: t('בדשבורד רואים את התורים שנקבעו, כמה אנשים ביקרו באתר, ואת הביקורות מהלקוחות. אפשר להסתיר ביקורת, לערוך את האתר ולנהל את המנוי.', 'The dashboard shows your bookings, how many people visited the site, and customer reviews. You can hide a review, edit the site and manage your plan.'),
    },
  ];

  const TIPS = [
    t('כתבו בתיאור את העיר או האזור שבו אתם עובדים.', 'Mention the city or area you work in.'),
    t('הכניסו מחירים אמיתיים. לקוחות סומכים יותר על מחיר ברור.', 'Use real prices. Customers trust a clear price more.'),
    t('הגדירו מספר וואטסאפ שאתם עונים בו, כדי לקבל פניות ותורים ישר לטלפון.', 'Set a WhatsApp number you answer, to get messages and bookings straight to your phone.'),
    t('בקשו מלקוחות מרוצים לכתוב ביקורת אחרי התור. ביקורות מגדילות אמון.', 'Ask happy customers to leave a review after their visit. Reviews build trust.'),
  ];

  return { SHOPS, STEPS, GUIDE, TIPS };
}

export default async function HomePage() {
  const t = await uiT();
  const { SHOPS, STEPS, GUIDE, TIPS } = homeTexts(t);
  return (
    <div dir={t.dir} lang={t.lang} className={`home ${homeBodyFont.variable}`}>
      {/* פתיחה וחלונות ראווה, על ציור אחד */}
      <div className="home-top">
        <div className="home-wrap">
          <nav className="home-nav" aria-label={t('ניווט ראשי', 'Main navigation')}>
            <Link href="/" aria-label={t('Opnyx, דף הבית', 'Opnyx, home')}>
              <Logo size={34} accent="var(--h-accent)" />
            </Link>

            <div className="home-nav__links">
              <a href="#how-it-works">{t('איך זה עובד', 'How it works')}</a>
              <a href="#templates">{t('דוגמאות', 'Examples')}</a>
              <a href="#guide">{t('מדריך', 'Guide')}</a>
              <Link href="/terms">{t('תקנון', 'Terms')}</Link>
            </div>

            <LangSwitch className="home-nav-link home-lang" />

            <HomeNavActions />
          </nav>

          <header className="home-hero home-shade">
            <h1>{t('לכל עסק מגיע חלון ראווה', 'Every business deserves a shop window')}</h1>
            <p className="home-hero__sub">{t('כותבים כמה מילים, ומקבלים אתר עם קביעת תורים.', 'Write a few words and get a website with online booking.')}</p>
            <div className="home-actions">
              <Link href="/create" className="home-btn home-btn--lg">
                {t('צרו אתר בחינם', 'Create a free site')}
              </Link>
              <span className="home-hero__note">{t('29 ₪ לחודש רק כשמפרסמים', '29 ₪ a month, only when you publish')}</span>
            </div>
          </header>
        </div>

        {/* אתרי דוגמה אמיתיים */}
        <section id="templates" className="home-street" aria-labelledby="templates-title">
          <h2 id="templates-title" className="home-sr">{t('אתרי דוגמה', 'Example sites')}</h2>
          <div className="home-wrap home-street__row">
            {SHOPS.map((shop) => (
              <Link key={shop.href} href={shop.href} className="home-shop">
                <span className="home-window">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={shop.img} alt={shop.alt} width={560} height={1120} />
                </span>
                <span className="home-shop__text home-shade">
                  <span className="home-shop__title">{shop.title}</span>
                  <span className="home-shop__desc">{shop.text}</span>
                  <span className="home-shop__go">{t('לצפייה באתר הדוגמה', 'View the example site')}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <main>
        {/* איך זה עובד */}
        <section id="how-it-works" className="home-how">
          <div className="home-wrap home-shade">
            <h2>{t('שלושה צעדים עד אתר באוויר', 'Three steps to a live site')}</h2>
            <ol className="home-how__list">
              {STEPS.map((step) => (
                <li key={step.title}>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* מדריך: איך יוצרים אתר */}
        <section id="guide" className="home-guide">
          <div className="home-wrap home-guide__grid">
            <div className="home-guide__head">
              <h2>{t('מדריך: איך יוצרים אתר לעסק', 'Guide: how to create a business website')}</h2>
              <p className="home-guide__lead">{t('מההרשמה ועד אתר חי עם קישור ללקוחות. לוקח כמה דקות.', 'From sign-up to a live site with a link for customers. It takes a few minutes.')}</p>
            </div>

            <div>
              <ol className="home-guide__steps">
                {GUIDE.map((step) => (
                  <li key={step.title} className="home-step">
                    <h3>{step.title}</h3>
                    <p>{step.text}</p>
                  </li>
                ))}
              </ol>

              <div className="home-tips">
                <h3>{t('טיפים לאתר שמביא לקוחות', 'Tips for a site that brings customers')}</h3>
                <ul>
                  {TIPS.map((tip) => (
                    <li key={tip}>{tip}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* מחיר ופוטר, על ציור אחד */}
      <div className="home-end">
        <section className="home-price" aria-label={t('מחיר', 'Price')}>
          <div className="home-wrap home-shade">
            <p className="home-price__big">
              {/* הרווח חשוב: בלעדיו הדפדפן מציג את סימן השקל בצד הלא נכון */}
              29 <span className="cur">₪</span>
              <small>{t('לחודש', 'a month')}</small>
            </p>
            <p className="home-price__text">{t('ליצור ולערוך בחינם. משלמים רק כשמפרסמים, ומבטלים מתי שרוצים.', 'Create and edit for free. Pay only when you publish, and cancel whenever you want.')}</p>
            <Link href="/create" className="home-btn home-btn--lg">
              {t('צרו אתר בחינם', 'Create a free site')}
            </Link>
          </div>
        </section>

        <footer className="home-footer">
          <div className="home-wrap home-footer__inner">
            <p>{t('© 2026 Opnyx. כל הזכויות שמורות.', '© 2026 Opnyx. All rights reserved.')}</p>
            <div className="home-footer__links">
              <Link href="/terms">{t('תקנון ותנאי שימוש', 'Terms of use')}</Link>
              <Link href="/login">{t('התחברות', 'Log in')}</Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
