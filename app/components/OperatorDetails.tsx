import { CONTACT_EMAIL, OPERATOR } from '../utils/config';
import { uiT } from '../utils/ui-lang';

// "פרטי המפעיל והתקשרות" בתחתית עמודי החוק. מציג רק את מה שמולא ב-config.
export default async function OperatorDetails({ heading }: { heading: string }) {
  const t = await uiT();
  return (
    <>
      <h2 className="text-xl font-bold text-slate-800 mt-6 mb-3">{heading}</h2>
      <p className="text-slate-600 leading-relaxed">
        {OPERATOR.legalName && <>{t('המפעיל:', 'Operator:')} {OPERATOR.legalName}<br /></>}
        {OPERATOR.taxId && <>{t('מספר עוסק:', 'Business number:')} {OPERATOR.taxId}<br /></>}
        {OPERATOR.address && <>{t('כתובת:', 'Address:')} {OPERATOR.address}<br /></>}
        {t('דוא"ל:', 'E-mail:')} <a href={`mailto:${CONTACT_EMAIL}`} className="text-blue-600 underline">{CONTACT_EMAIL}</a>
      </p>
    </>
  );
}
