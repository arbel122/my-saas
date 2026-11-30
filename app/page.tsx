import type { Viewport } from 'next';
import Link from 'next/link';
import { Assistant } from 'next/font/google';
import HomeNavActions from '@/app/components/HomeNavActions';
import Logo from '@/app/components/Logo';
import './home.css';

const bodyFont = Assistant({ subsets: ['hebrew', 'latin'], weight: ['400', '600', '700'], variable: '--font-home-body' });

export const viewport: Viewport = { themeColor: '#03100b', width: 'device-width', initialScale: 1 };

const SHOPS = [
  {
    href: '/demo/lawyer',
    img: '/home/lawyer.jpg',
    alt: 'אתר הדוגמה של משרד עורכי דין: כותרת בסריף ותמונה כהה',
    title: 'משרד עורכי דין',
    text: 'תחומי התמחות ופגישת ייעוץ',
  },
  {
    href: '/demo/salon',
    img: '/home/salon.jpg',
    alt: 'אתר הדוגמה של מספרה: כותרת, תמונה וכפתור לקביעת תור',
    title: 'מספרה',
    text: 'טיפולים, מחירים וקביעת תור',
  },
  {
    href: '/demo/home-services',
    img: '/home/home-services.jpg',
    alt: 'אתר הדוגמה של שיפוצים: כותרת בולטת ותמונת חדר רחצה',
    title: 'שיפוצים',
    text: 'עבודות, שירותים ופנייה בוואטסאפ',
  },
];

const STEPS = [
  { title: 'כותבים', text: 'כמה מילים על העסק, השירותים והאזור.' },
  { title: 'מתקנים', text: 'משנים טקסטים, מחירים, תמונות וצבע ישר באתר.' },
  { title: 'מפרסמים', text: 'מקבלים קישור ושולחים ללקוחות בוואטסאפ.' },
];

const GUIDE = [
  {
    title: 'נכנסים וצוללים ישר פנימה',
    text: 'לוחצים על "צרו אתר בחינם". אפשר ליצור ולערוך את האתר בלי לשלם. תשלום נדרש רק ברגע הפרסום.',
  },
  {
    title: 'מתארים את העסק',
    text: 'כותבים כמה משפטים: מה העסק עושה, אילו שירותים יש ובאיזה אזור. ככל שהתיאור מדויק יותר, האתר יצא טוב יותר.',
  },
  {
    title: 'עונים על שתי שאלות קצרות',
    text: 'האם הלקוחות יכולים לקבוע תור אונליין? האם יש לך מוצרים למכירה? לפי התשובות האתר יכלול יומן תורים, קטלוג מוצרים, או את שניהם.',
  },
  {
    title: 'ה-AI בונה את האתר',
    text: 'תוך שניות מקבלים אתר שלם: כותרת, טקסט על העסק, שירותים עם מחירים, תמונות וכפתור וואטסאפ.',
  },
  {
    title: 'עורכים ומתאימים',
    text: 'משנים טקסטים ומחירים ישירות באתר, בוחרים צבע שמתאים למותג, וקובעים שעות פעילות וימי חופש. כך הלקוחות יראו רק שעות פנויות אמיתיות.',
  },
  {
    title: 'מפרסמים ומקבלים קישור',
    text: 'המנוי עולה 29 ₪ לחודש בתשלום מאובטח דרך PayPal, ואפשר לבטל בכל רגע. מיד אחרי התשלום האתר באוויר ומקבלים קישור לשלוח ללקוחות, לשים בביו באינסטגרם או בסטטוס בוואטסאפ.',
  },
  {
    title: 'מנהלים מהדשבורד',
    text: 'בדשבורד רואים את התורים שנקבעו, כמה אנשים ביקרו באתר, ואת הביקורות מהלקוחות. אפשר להסתיר ביקורת, לערוך את האתר ולנהל את המנוי.',
  },
];

const TIPS = [
  'כתבו בתיאור את העיר או האזור שבו אתם עובדים.',
  'הכניסו מחירים אמיתיים. לקוחות סומכים יותר על מחיר ברור.',
  'הגדירו מספר וואטסאפ שאתם עונים בו, כדי לקבל פניות ותורים ישר לטלפון.',
  'בקשו מלקוחות מרוצים לכתוב ביקורת אחרי התור. ביקורות מגדילות אמון.',
];

export default function HomePage() {
  return (
    <div dir="rtl" className={`home ${bodyFont.variable}`}>
      {/* פתיחה וחלונות ראווה, על ציור אחד */}
      <div className="home-top">
        <div className="home-wrap">
          <nav className="home-nav" aria-label="ניווט ראשי">
            <Link href="/" aria-label="Opnyx, דף הבית">
              <Logo size={34} accent="var(--h-accent)" />
            </Link>

            <div className="home-nav__links">
              <a href="#how-it-works">איך זה עובד</a>
              <a href="#templates">דוגמאות</a>
              <a href="#guide">מדריך</a>
              <Link href="/terms">תקנון</Link>
            </div>

            <HomeNavActions />
          </nav>

          <header className="home-hero home-shade">
            <h1>לכל עסק מגיע חלון ראווה</h1>
            <p className="home-hero__sub">כותבים כמה מילים, ומקבלים אתר עם קביעת תורים.</p>
            <div className="home-actions">
              <Link href="/create" className="home-btn home-btn--lg">
                צרו אתר בחינם
              </Link>
              <span className="home-hero__note">29 ₪ לחודש רק כשמפרסמים</span>
            </div>
          </header>
        </div>

        {/* אתרי דוגמה אמיתיים */}
        <section id="templates" className="home-street" aria-labelledby="templates-title">
          <h2 id="templates-title" className="home-sr">אתרי דוגמה</h2>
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
                  <span className="home-shop__go">לצפייה באתר הדוגמה</span>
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
            <h2>שלושה צעדים עד אתר באוויר</h2>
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
              <h2>מדריך: איך יוצרים אתר לעסק</h2>
              <p className="home-guide__lead">מההרשמה ועד אתר חי עם קישור ללקוחות. לוקח כמה דקות.</p>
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
                <h3>טיפים לאתר שמביא לקוחות</h3>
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
        <section className="home-price" aria-label="מחיר">
          <div className="home-wrap home-shade">
            <p className="home-price__big">
              {/* הרווח חשוב: בלעדיו הדפדפן מציג את סימן השקל בצד הלא נכון */}
              29 <span className="cur">₪</span>
              <small>לחודש</small>
            </p>
            <p className="home-price__text">ליצור ולערוך בחינם. משלמים רק כשמפרסמים, ומבטלים מתי שרוצים.</p>
            <Link href="/create" className="home-btn home-btn--lg">
              צרו אתר בחינם
            </Link>
          </div>
        </section>

        <footer className="home-footer">
          <div className="home-wrap home-footer__inner">
            <p>© 2026 Opnyx. כל הזכויות שמורות.</p>
            <div className="home-footer__links">
              <Link href="/terms">תקנון ותנאי שימוש</Link>
              <Link href="/login">התחברות</Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
