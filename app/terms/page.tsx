import Link from 'next/link';
import OperatorDetails from '../components/OperatorDetails';
import LegalShell from '../components/LegalShell';
import { LEGAL_UPDATED } from '../utils/config';
import { uiT } from '../utils/ui-lang';

export async function generateMetadata() {
  const t = await uiT();
  return { title: t('תקנון ותנאי שימוש | Opnyx', 'Terms of use | Opnyx') };
}

// באנגלית מוצג תרגום לנוחות, והנוסח העברי הוא המחייב (ההערה ב-LegalShell)
export default async function TermsPage() {
  const t = await uiT();
  const h2 = 'text-xl font-bold text-slate-800 mt-6 mb-3';
  const p = 'text-slate-600 mb-4 leading-relaxed';

  return (
    <LegalShell>
      <h1 className="text-3xl font-extrabold text-slate-900 mb-6">{t('תקנון ותנאי שימוש', 'Terms of use')} 📜</h1>
      <p className="text-sm text-slate-500 -mt-4 mb-6">{t('עודכן לאחרונה:', 'Last updated:')} {t(LEGAL_UPDATED.he, LEGAL_UPDATED.en)}</p>

      <p className="text-slate-600 mb-6 leading-relaxed">
        {t('ברוכים הבאים ל-Opnyx, פלטפורמה לבניית אתרים לעסקים. השימוש בשירות מותנה בהסכמתך לתנאים אלה. מדיניות הפרטיות נמצאת', 'Welcome to Opnyx, a platform for building websites for businesses. Using the service is subject to your agreement to these terms. The privacy policy is')}{' '}
        <Link href="/privacy" className="text-blue-600 underline">{t('כאן', 'here')}</Link>.
      </p>

      <h2 className={h2}>{t('1. חשבון ושימוש', '1. Account and use')}</h2>
      <p className={p}>{t('יצירת אתר וקביעת תור דורשות חשבון. אתה אחראי לשמירת הסיסמה ולפעולות המתבצעות בחשבונך, ומתחייב למסור פרטים נכונים.', 'Creating a site and booking an appointment require an account. You are responsible for keeping your password safe and for actions taken in your account, and you agree to give accurate details.')}</p>

      <h2 className={h2}>{t('2. תשלומים ומנוי חודשי', '2. Payments and monthly plan')}</h2>
      <p className={p}>{t('יצירה ועריכה של אתר אפשריות ללא תשלום. פרסום האתר, וכן קבלת תורים באמצעותו, כרוכים במנוי חודשי מתחדש (29 ₪ לחודש, אלא אם צוין אחרת במסך התשלום). החיוב מבוצע מראש בכל חודש באמצעות PayPal.', 'Creating and editing a site is free. Publishing the site, and taking bookings through it, require a renewing monthly plan (29 ₪ a month, unless stated otherwise on the payment screen). The charge is made in advance each month through PayPal.')}</p>

      <h2 className={h2}>{t('3. ביטול מנוי', '3. Cancelling the plan')}</h2>
      <p className={p}>{t('ניתן לבטל את המנוי בכל עת מהגדרות החשבון, ללא קנס. הביטול מפסיק חיובים עתידיים, והאתר נשאר פעיל עד תום התקופה ששולמה. לאחר מכן האתר מפסיק להיות מפורסם.', 'You can cancel the plan at any time from your account settings, with no penalty. Cancelling stops future charges, and the site stays live until the end of the paid period. After that the site is no longer published.')}</p>
      <p className={p}>{t('אין באמור כדי לגרוע מזכויות הביטול וההחזר של צרכן לפי חוק הגנת הצרכן, התשמ"א-1981 ותקנותיו. צרכן שמבקש לבטל עסקה ולקבל החזר כספי בהתאם לחוק יכול לפנות אלינו בפרטים שבסוף התקנון.', 'Nothing here limits a consumer\'s cancellation and refund rights under the Consumer Protection Law, 5741-1981, and its regulations. A consumer who wants to cancel a transaction and get a refund under the law can contact us using the details at the end of these terms.')}</p>

      <h2 className={h2}>{t('4. אחריות על תוכן האתר', '4. Responsibility for site content')}</h2>
      <p className={p}>{t('בעל העסק אחראי באופן בלעדי לכל התוכן באתרו (טקסטים, תמונות, מחירים, פרטי קשר והבטחות לגולשים), לרבות תוכן שנוצר בעזרת בינה מלאכותית. תוכן כזה עלול להכיל שגיאות, ולכן חובה לעבור עליו ולתקנו לפני הפרסום. אסור להעלות תוכן בלתי חוקי, מטעה, פוגעני, או כזה שמפר זכויות יוצרים או פרטיות.', 'The business owner is solely responsible for all content on their site (texts, images, prices, contact details and promises to visitors), including content created with AI. Such content may contain errors, so you must review and correct it before publishing. You may not upload content that is illegal, misleading, offensive, or that infringes copyright or privacy.')}</p>

      <h2 className={h2}>{t('5. תורים וביקורות', '5. Bookings and reviews')}</h2>
      <p className={p}>{t('התורים נקבעים בין הלקוח לבין העסק. אנו מספקים את התשתית בלבד, ואיננו צד להסכם ביניהם ואיננו אחראים לאי הגעה, לביטול או לאיכות השירות של העסק. ביקורות מוצגות בשם פרטי ואות ראשונה של שם המשפחה, ורק על תור שהתקיים. בעל העסק רשאי להסתיר ביקורת פוגענית או שקרית, ואנו רשאים להסיר תוכן שמפר תנאים אלה.', 'Bookings are made between the customer and the business. We only provide the platform, are not a party to the agreement between them, and are not responsible for no-shows, cancellations or the quality of the business\'s service. Reviews are shown with a first name and the first letter of the last name, and only for an appointment that took place. The business owner may hide an offensive or false review, and we may remove content that breaks these terms.')}</p>

      <h2 className={h2}>{t('6. נגישות ופרטיות של אתרי העסקים', '6. Accessibility and privacy of business sites')}</h2>
      <p className={p}>{t('אנו משקיעים בהנגשת הפלטפורמה והאתרים שנוצרים בה. בעל העסק אחראי להתאים את התוכן שהוא מוסיף (תמונות עם תיאור, טקסט ברור) ולטפל במידע האישי של לקוחותיו בהתאם לדין.', 'We work to make the platform and the sites built on it accessible. The business owner is responsible for adapting the content they add (images with descriptions, clear text) and for handling their customers\' personal information according to the law.')}</p>

      <h2 className={h2}>{t('7. קניין רוחני', '7. Intellectual property')}</h2>
      <p className={p}>{t('הפלטפורמה, הקוד, העיצובים, התבניות, הלוגו והשם Opnyx שייכים למפעיל, ואסור להעתיק, לשכפל או להפיץ אותם ללא אישור בכתב. התוכן שבעל העסק מעלה לאתרו (טקסטים, תמונות, לוגו) נשאר שלו, והוא מעניק לנו רשות להציג אותו לצורך הפעלת האתר. בעל העסק מצהיר שיש לו זכות להשתמש בכל תוכן שהוא מעלה.', 'The platform, code, designs, templates, logo and the name Opnyx belong to the operator, and may not be copied, reproduced or distributed without written permission. The content a business owner uploads to their site (texts, images, logo) remains theirs, and they give us permission to display it in order to run the site. The business owner confirms they have the right to use any content they upload.')}</p>

      <h2 className={h2}>{t('8. מידע כללי בלבד', '8. General information only')}</h2>
      <p className={p}>{t('ההסברים, המדריכים וההמלצות באתר Opnyx ניתנים לידיעה כללית בלבד, ואינם ייעוץ משפטי, חשבונאי, מיסויי או מקצועי אחר. התוכן באתרי העסקים נכתב באחריות בעלי העסקים.', 'The explanations, guides and recommendations on Opnyx are for general information only, and are not legal, accounting, tax or other professional advice. The content on business sites is written under the responsibility of the business owners.')}</p>

      <h2 className={h2}>{t('9. הגבלת אחריות', '9. Limitation of liability')}</h2>
      <p className={p}>{t('השירות ניתן "כפי שהוא". אנו עושים מאמץ סביר לזמינות ולדיוק, אך איננו אחראים לנזק ישיר או עקיף, לרבות אובדן הכנסה או תורים, עקב תקלות, נפילת שרתים, שיבושים מחוץ לשליטתנו או תוכן שנוצר על ידי בינה מלאכותית. האחריות הכוללת שלנו מוגבלת לסכום ששולם על ידך בשלושת החודשים שקדמו לאירוע.', 'The service is provided "as is". We make a reasonable effort to keep it available and accurate, but we are not liable for direct or indirect damage, including lost income or bookings, caused by faults, server outages, disruptions beyond our control or AI-generated content. Our total liability is limited to the amount you paid in the three months before the event.')}</p>

      <h2 className={h2}>{t('10. שינויים והפסקת שירות', '10. Changes and suspension of service')}</h2>
      <p className={p}>{t('אנו רשאים לעדכן את התקנון והשירות, ונודיע על שינויים מהותיים. אנו רשאים להשעות חשבון שמפר את התנאים. הדין החל הוא הדין הישראלי, וסמכות השיפוט נתונה לבתי המשפט המוסמכים בישראל.', 'We may update these terms and the service, and we will give notice of material changes. We may suspend an account that breaks the terms. Israeli law applies, and the competent courts in Israel have jurisdiction.')}</p>

      <OperatorDetails heading={t('11. יצירת קשר ותמיכה', '11. Contact and support')} />
    </LegalShell>
  );
}
