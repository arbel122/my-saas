import { tr, type SiteLang } from '../utils/site-lang';
import { LEGAL_UPDATED } from '../utils/config';

// תוכן הצהרת הנגישות. משמש גם להצהרה של Opnyx וגם להצהרה של כל אתר עסק (עם הפרטים של העסק).
// לפי תקנות שוויון זכויות לאנשים עם מוגבלות (התאמות נגישות לשירות): רמת ההנגשה, ההתאמות שבוצעו,
// מה עוד לא נגיש, נגישות פיזית, פרטי קשר לפניות בנושא נגישות ותאריך עדכון.
type Props = {
  lang: SiteLang;
  // שם העסק. ריק = ההצהרה של Opnyx עצמה
  businessName?: string;
  contactName?: string;
  phone?: string;
  email?: string;
  address?: string;
  // נגישות פיזית: מה שבעל העסק כתב. ריק = משפט ברירת מחדל
  physical?: string;
};

export default function AccessibilityStatement({ lang, businessName, contactName, phone, email, address, physical }: Props) {
  const t = (he: string, en: string) => tr(lang, he, en);
  const h2 = 'text-xl font-bold text-slate-800 mt-6 mb-3';
  const p = 'text-slate-600 mb-4 leading-relaxed';
  const ul = 'list-disc list-inside text-slate-600 space-y-2 mb-6';
  const isBusiness = !!businessName;

  return (
    <>
      <h1 className="text-3xl font-extrabold text-slate-900 mb-6">
        {isBusiness ? t(`הצהרת נגישות: ${businessName}`, `Accessibility statement: ${businessName}`) : t('הצהרת נגישות', 'Accessibility statement')}
      </h1>
      <p className="text-sm text-slate-500 -mt-4 mb-6">{t('עודכן לאחרונה:', 'Last updated:')} {t(LEGAL_UPDATED.he, LEGAL_UPDATED.en)}</p>

      <p className={p}>
        {isBusiness
          ? t('אנו רואים חשיבות בהנגשת האתר והשירות לאנשים עם מוגבלות, כדי שכולם יוכלו לגלוש, לקבל מידע ולקבוע תור בנוחות. האתר נבנה בפלטפורמת Opnyx.', 'We want our site and service to be accessible to people with disabilities, so that everyone can browse, get information and book comfortably. The site was built on the Opnyx platform.')
          : t('אנו רואים חשיבות בהנגשת האתר והשירותים שלנו לאנשים עם מוגבלות, כדי שכולם יוכלו לגלוש ולהשתמש בהם בנוחות. ההתאמות שלמטה חלות גם על אתרי העסקים שנבנים ב-Opnyx.', 'We want our site and services to be accessible to people with disabilities, so that everyone can browse and use them comfortably. The adjustments below also apply to the business sites built on Opnyx.')}
      </p>

      <h2 className={h2}>{t('רמת ההנגשה', 'Accessibility level')}</h2>
      <p className={p}>{t('אנו פועלים להתאים את האתר לתקן הישראלי ת"י 5568, המבוסס על הנחיות WCAG 2.0 ברמה AA.', 'We work to adapt the site to Israeli Standard 5568, which is based on the WCAG 2.0 guidelines at level AA.')}</p>

      <h2 className={h2}>{t('ההתאמות שבוצעו באתר', 'Adjustments made on the site')}</h2>
      <ul className={ul}>
        <li>{t('אפשר לנווט ולהפעיל את האתר במקלדת, כולל סגירת חלון קביעת התור במקש Esc.', 'The site can be navigated and used with a keyboard, including closing the booking window with the Esc key.')}</li>
        <li>{t('מבנה כותרות, תוויות לשדות ולכפתורים, ותיאורים לתמונות, לטובת קוראי מסך.', 'Heading structure, labels for fields and buttons, and image descriptions, for screen readers.')}</li>
        <li>{t('תפריט נגישות (הכפתור בפינת המסך) להגדלת טקסט ולניגודיות גבוהה.', 'An accessibility menu (the button in the corner of the screen) for larger text and high contrast.')}</li>
        <li>{t('התאמה לטלפונים ולטאבלטים, ואפשרות להגדיל את התצוגה בדפדפן בלי לאבד תוכן.', 'Support for phones and tablets, and browser zoom without losing content.')}</li>
        <li>{t('סימון של הרכיב שבפוקוס בזמן ניווט במקלדת.', 'An outline on the element in focus while navigating with a keyboard.')}</li>
        <li>{t('שפת הדף מוגדרת (עברית או אנגלית), כדי שקוראי מסך יקראו אותו נכון.', 'The page language is set (Hebrew or English), so screen readers read it correctly.')}</li>
      </ul>

      <h2 className={h2}>{t('מה עוד לא נגיש במלואו', 'What is not yet fully accessible')}</h2>
      <p className={p}>
        {isBusiness
          ? t('ייתכן שחלק מהתמונות שהועלו לאתר חסרות תיאור מלא. קישורים חיצוניים (וואטסאפ, Google Maps, Waze) נפתחים בשירותים של חברות אחרות, שאחראיות לנגישות שלהם. אם נתקלתם בבעיה, נשמח לעזור ולתקן.', 'Some images uploaded to the site may not have a full description. External links (WhatsApp, Google Maps, Waze) open services of other companies, which are responsible for their own accessibility. If you run into a problem, we will be glad to help and fix it.')
          : t('ייתכן שחלק מהתוכן שבעלי העסקים מעלים לאתריהם (למשל תמונות) חסר תיאור מלא. חלון התשלום של PayPal ושירותים חיצוניים אחרים מופעלים בידי חברות אחרות, שאחראיות לנגישות שלהם. אנו ממשיכים לבדוק ולשפר את האתר.', 'Some content business owners upload to their sites (for example images) may not have a full description. The PayPal payment window and other external services are run by other companies, which are responsible for their own accessibility. We keep checking and improving the site.')}
      </p>

      <h2 className={h2}>{t('נגישות פיזית', 'Physical accessibility')}</h2>
      <p className={`${p} whitespace-pre-line`}>
        {isBusiness
          ? physical?.trim() || t('לפרטים על הנגישות הפיזית בעסק (חניה, כניסה, שירותים), צרו איתנו קשר לפני ההגעה ונשמח לעזור.', 'For details about physical accessibility at the business (parking, entrance, restrooms), please contact us before you come and we will be glad to help.')
          : t('Opnyx הוא שירות מקוון בלבד, ואין לו משרד שמקבל קהל.', 'Opnyx is an online service only, and has no office that receives the public.')}
      </p>

      <h2 className={h2}>{t('פניות בנושא נגישות', 'Accessibility contact')}</h2>
      <p className={p}>{t('נתקלתם בבעיית נגישות, או שאתם צריכים את המידע באופן אחר? פנו אלינו ונטפל בפנייה בהקדם:', 'Ran into an accessibility problem, or need the information in another way? Contact us and we will handle it promptly:')}</p>
      <ul className="text-slate-600 space-y-1 mb-2">
        {contactName && <li>{t('איש קשר:', 'Contact:')} {contactName}</li>}
        {phone && (
          <li>
            {t('טלפון:', 'Phone:')} <a href={`tel:${phone}`} dir="ltr" className="text-blue-600 underline">{phone}</a>
          </li>
        )}
        {email && (
          <li>
            {t('דוא"ל:', 'E-mail:')} <a href={`mailto:${email}`} className="text-blue-600 underline">{email}</a>
          </li>
        )}
        {address && <li>{t('כתובת:', 'Address:')} {address}</li>}
      </ul>
    </>
  );
}
