import OperatorDetails from '../components/OperatorDetails';
import LegalShell from '../components/LegalShell';
import { uiT } from '../utils/ui-lang';

export async function generateMetadata() {
  const t = await uiT();
  return { title: t('מדיניות פרטיות | Opnyx', 'Privacy policy | Opnyx') };
}

// באנגלית מוצג תרגום לנוחות, והנוסח העברי הוא המחייב (ההערה ב-LegalShell)
export default async function PrivacyPage() {
  const t = await uiT();
  const h2 = 'text-xl font-bold text-slate-800 mt-6 mb-3';
  const p = 'text-slate-600 mb-4 leading-relaxed';
  const ul = 'list-disc list-inside text-slate-600 space-y-2 mb-6';

  return (
    <LegalShell>
      <h1 className="text-3xl font-extrabold text-slate-900 mb-6">{t('מדיניות פרטיות', 'Privacy policy')} 🔒</h1>

      <p className="text-slate-600 mb-6 leading-relaxed">
        {t('אנו מכבדים את פרטיות המשתמשים בשירות. מסמך זה מסביר איזה מידע נאסף, כיצד משתמשים בו ומהן זכויותיך. השירות מיועד לשני סוגי משתמשים: בעלי עסקים שבונים אתר, ולקוחות של אותם עסקים שקובעים תורים וכותבים ביקורות.', 'We respect the privacy of the people who use the service. This document explains what information is collected, how it is used and what your rights are. The service is for two kinds of users: business owners who build a site, and customers of those businesses who book appointments and write reviews.')}
      </p>

      <h2 className={h2}>{t('1. איזה מידע נאסף', '1. What information is collected')}</h2>
      <p className={p}><strong>{t('בעלי עסקים:', 'Business owners:')}</strong> {t('כתובת אימייל, סיסמה (מאוחסנת מוצפנת אצל ספק ההזדהות), תוכן האתר שנוצר (טקסטים, תמונות, שירותים, מחירים ופרטי התקשרות) ופרטי המנוי. פרטי תשלום מעובדים ישירות אצל PayPal ואינם נשמרים אצלנו.', 'E-mail address, password (stored encrypted by the sign-in provider), the site content created (texts, images, services, prices and contact details) and plan details. Payment details are processed directly by PayPal and are not stored by us.')}</p>
      <p className={p}><strong>{t('לקוחות של עסקים:', 'Customers of businesses:')}</strong> {t('אימייל וסיסמה לחשבון הלקוח, וכן שם מלא, מספר טלפון, השירות והמועד שנבחרו בעת קביעת תור, וביקורות שנכתבו.', 'E-mail and password for the customer account, as well as full name, phone number, the service and time chosen when booking, and reviews written.')}</p>
      <p className={p}>{t('בנוסף נאספים נתונים טכניים הדרושים לתפעול ולאבטחה (כתובת IP לצורך הגבלת ניצול לרעה, וספירת צפיות באתרים).', 'Technical data needed for operation and security is also collected (IP address to limit abuse, and counting site views).')}</p>

      <h2 className={h2}>{t('2. למה משתמשים במידע', '2. What the information is used for')}</h2>
      <ul className={ul}>
        <li>{t('אספקת השירות: יצירת האתר, ניהול תורים והצגת ביקורות.', 'Providing the service: creating the site, managing bookings and showing reviews.')}</li>
        <li>{t('ניהול מנויים וחיובים.', 'Managing plans and charges.')}</li>
        <li>{t('תמיכה טכנית ושליחת הודעות הכרחיות על השירות.', 'Technical support and sending necessary messages about the service.')}</li>
        <li>{t('אבטחה ומניעת הונאה ושימוש לרעה.', 'Security and preventing fraud and abuse.')}</li>
      </ul>
      <p className={p}>{t('איננו מוכרים מידע אישי ואיננו משתמשים בו לפרסום של צדדים שלישיים.', 'We do not sell personal information and do not use it for third-party advertising.')}</p>

      <h2 className={h2}>{t('3. מי רואה את המידע', '3. Who sees the information')}</h2>
      <ul className={ul}>
        <li><strong>{t('העסק שקבעת אצלו תור', 'The business you booked with')}</strong> {t('רואה את שמך, הטלפון שלך ופרטי התור, כדי לתת לך שירות.', 'sees your name, your phone number and the booking details, so it can serve you.')}</li>
        <li><strong>{t('ביקורת שכתבת', 'A review you wrote')}</strong> {t('מוצגת באתר העסק בשם פרטי ואות ראשונה של שם המשפחה בלבד.', 'is shown on the business site with only your first name and the first letter of your last name.')}</li>
        <li><strong>{t('ספקי תשתית', 'Infrastructure providers')}</strong> {t('שמעבדים מידע עבורנו לצורך תפעול השירות: Supabase (מסד נתונים והזדהות), Vercel (אחסון), PayPal (תשלומים), Brevo (שליחת מיילים, כולל הודעות על תור שנקבע או בוטל, שנשלחות ללקוח, לבעל העסק ולאיש הצוות ומכילות את שם הלקוח, הטלפון ופרטי התור), ו-OpenRouter (בניית טקסטים באמצעות בינה מלאכותית מתוך תיאור העסק שנמסר). חלק מספקים אלה מעבדים מידע מחוץ לישראל.', 'that process information for us to run the service: Supabase (database and sign-in), Vercel (hosting), PayPal (payments), Brevo (sending e-mails, including messages about a booking made or cancelled, sent to the customer, the business owner and the staff member, containing the customer\'s name, phone and booking details), and OpenRouter (writing texts with AI from the business description given). Some of these providers process information outside Israel.')}</li>
        <li>{t('רשויות, כאשר אנו מחויבים לכך בדין.', 'Authorities, when the law requires us to.')}</li>
      </ul>

      <h2 className={h2}>{t('4. אבטחת מידע ושמירה', '4. Security and retention')}</h2>
      <p className={p}>{t('הגישה למידע מוגנת בהרשאות לפי משתמש, והתקשורת מוצפנת. אנו שומרים מידע כל עוד החשבון פעיל או כנדרש לשם מתן השירות ועמידה בדין. ניתן לבקש מחיקה בכל עת.', 'Access to information is protected by per-user permissions, and communication is encrypted. We keep information as long as the account is active or as needed to provide the service and comply with the law. You can ask for deletion at any time.')}</p>

      <h2 className={h2}>{t('5. עוגיות (Cookies) וזיכרון מקומי', '5. Cookies and local storage')}</h2>
      <p className={p}>{t('המערכת משתמשת בעוגיות וב-LocalStorage להתחברות, לשמירת העדפות ולשמירת טיוטות בעת עריכה. ניתן לחסום עוגיות בהגדרות הדפדפן, אך חלק מהשירות עלול לא לפעול.', 'The system uses cookies and LocalStorage for signing in, saving preferences and saving drafts while editing. You can block cookies in your browser settings, but parts of the service may not work.')}</p>

      <h2 className={h2}>{t('6. הזכויות שלך', '6. Your rights')}</h2>
      <p className={p}>{t('זכותך לעיין במידע שנשמר עליך, לתקן אותו ולבקש את מחיקתו. לבקשה, פנו אלינו בפרטים שלמטה ונטפל בה בהקדם.', 'You have the right to see the information kept about you, correct it and ask for it to be deleted. To make a request, contact us using the details below and we will handle it promptly.')}</p>

      <OperatorDetails heading={t('7. פרטי המפעיל ויצירת קשר', '7. Operator details and contact')} />
    </LegalShell>
  );
}
