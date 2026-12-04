import Link from 'next/link';
import LangSwitch from './LangSwitch';
import { uiT } from '../utils/ui-lang';

// מעטפת לעמודי החוק (תקנון, פרטיות, נגישות): כפתור עברית/English, ובאנגלית הערה שהנוסח העברי הוא המחייב.
export default async function LegalShell({ children, bindingNote = true }: { children: React.ReactNode; bindingNote?: boolean }) {
  const t = await uiT();
  return (
    <div className="min-h-screen bg-slate-50 py-16 px-6" dir={t.dir} lang={t.lang}>
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-4 text-sm font-bold">
          <Link href="/" className="text-slate-600 hover:text-slate-900">{t('חזרה לדף הבית', 'Back to home')}</Link>
          <LangSwitch className="text-blue-700 hover:text-blue-900" />
        </div>
        <div className="bg-white p-8 md:p-12 rounded-3xl shadow-sm border border-slate-200">
          {t.lang === 'en' && bindingNote && (
            <p className="mb-6 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900">
              This is a translation for convenience. If there is any difference between this text and the Hebrew version, the Hebrew version is the binding one.
            </p>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
