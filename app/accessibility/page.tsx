import { Metadata } from 'next';
import { CONTACT_EMAIL, OPERATOR, SUPPORT_WHATSAPP } from '../utils/config';
import LegalShell from '../components/LegalShell';
import AccessibilityStatement from '../components/AccessibilityStatement';
import { uiT } from '../utils/ui-lang';

export async function generateMetadata(): Promise<Metadata> {
  const t = await uiT();
  return {
    title: t('הצהרת נגישות | Opnyx', 'Accessibility statement | Opnyx'),
    description: t('הצהרת הנגישות והתאמות הנגישות שבוצעו באתר Opnyx', 'The accessibility statement and the accessibility adjustments made on Opnyx'),
  };
}

// מספר התמיכה בפורמט ישראלי לתצוגה: 972509388865 -> 050-9388865
const supportPhone = `0${SUPPORT_WHATSAPP.slice(3, 5)}-${SUPPORT_WHATSAPP.slice(5)}`;

export default async function AccessibilityPage() {
  const t = await uiT();
  return (
    <LegalShell bindingNote={false}>
      <AccessibilityStatement lang={t.lang} contactName={OPERATOR.legalName || undefined} phone={supportPhone} email={CONTACT_EMAIL} />
    </LegalShell>
  );
}
