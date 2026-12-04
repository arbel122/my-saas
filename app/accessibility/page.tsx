import { Metadata } from 'next';
import { CONTACT_EMAIL } from '../utils/config';
import LegalShell from '../components/LegalShell';
import { uiT } from '../utils/ui-lang';

export async function generateMetadata(): Promise<Metadata> {
  const t = await uiT();
  return {
    title: t('הצהרת נגישות | Opnyx', 'Accessibility statement | Opnyx'),
    description: t('הצהרת הנגישות והתאמות הנגישות שבוצעו באתר Opnyx', 'The accessibility statement and the accessibility adjustments made on Opnyx'),
  };
}

export default async function AccessibilityPage() {
  const t = await uiT();
  return (
    <LegalShell bindingNote={false}>
      <h1 className="text-3xl font-extrabold text-slate-900 mb-6">{t('הצהרת נגישות', 'Accessibility statement')} ♿</h1>

      <p className="text-slate-600 mb-6 leading-relaxed">
        {t('אנו פועלים רבות על מנת להנגיש את האתר והשירותים שלנו לאנשים עם מוגבלות, במטרה לאפשר לכלל האוכלוסייה גלישה נוחה ונגישה.', 'We work hard to make our site and services accessible to people with disabilities, so that everyone can browse comfortably.')}
      </p>

      <h2 className="text-xl font-bold text-slate-800 mt-6 mb-3">{t('התאמות הנגישות שבוצעו באתר:', 'Accessibility adjustments made on the site:')}</h2>
      <ul className="list-disc list-inside text-slate-600 space-y-2 mb-6">
        <li>{t('סרגל נגישות המאפשר הגדלת טקסט ושינוי ניגודיות.', 'An accessibility toolbar for larger text and changing contrast.')}</li>
        <li>{t('התאמה מלאה לגלישה באמצעות מקלדת.', 'Full support for keyboard browsing.')}</li>
        <li>{t('תמיכה בקוראי מסך ומבנה נתונים תקני.', 'Support for screen readers and standard page structure.')}</li>
        <li>{t('עיצוב מותאם למכשירים ניידים וטאבלטים.', 'A design adapted to phones and tablets.')}</li>
      </ul>

      <h2 className="text-xl font-bold text-slate-800 mt-6 mb-3">{t('פרטי רכז/ת נגישות ליצירת קשר:', 'Accessibility contact:')}</h2>
      <p className="text-slate-600">
        {t('אם נתקלתם בבעיית נגישות או שיש לכם הצעה לשיפור, נשמח שתפנו אלינו:', 'If you ran into an accessibility problem or have a suggestion, please contact us:')}
        <br />
        📧 {t('דוא"ל:', 'E-mail:')} <a href={`mailto:${CONTACT_EMAIL}`} className="text-blue-600 underline">{CONTACT_EMAIL}</a>
      </p>
    </LegalShell>
  );
}
