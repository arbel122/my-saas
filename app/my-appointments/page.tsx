import Link from 'next/link';
import MyAppointmentsList from '@/app/components/MyAppointmentsList';
import Logo from '@/app/components/Logo';
import LangSwitch from '@/app/components/LangSwitch';
import { uiT } from '@/app/utils/ui-lang';

export async function generateMetadata() {
  const t = await uiT();
  return { title: t('התורים שלי | Opnyx', 'My appointments | Opnyx') };
}

// המקום הקבוע של הלקוח: כל התורים שקבע, בכל האתרים, מהחשבון שלו.
export default async function MyAppointmentsPage() {
  const t = await uiT();
  return (
    <div dir={t.dir} lang={t.lang} className="min-h-screen bg-gray-50 font-sans">
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-2xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" aria-label="Opnyx"><Logo size={28} tone="light" /></Link>
          <div className="flex items-center gap-2">
            <Link href="/account" className="text-sm font-bold text-gray-600 hover:text-gray-900 px-2 py-2">{t('הגדרות חשבון', 'Account settings')}</Link>
            <Link href="/dashboard" className="text-sm font-bold text-gray-600 hover:text-gray-900 px-2 py-2">{t('לדשבורד', 'Dashboard')}</Link>
            <LangSwitch />
          </div>
        </div>
      </nav>
      <main className="max-w-2xl mx-auto px-6 py-10 space-y-6">
        <div>
          <h1 className="text-3xl font-black text-gray-900">{t('התורים שלי', 'My appointments')}</h1>
          <p className="text-gray-500 mt-1">{t('כל התורים שקבעת, בכל מכשיר. אפשר לבטל לפני התור, ולכתוב ביקורת אחריו.', 'All the appointments you booked, on any device. You can cancel before an appointment and leave a review after it.')}</p>
        </div>
        <MyAppointmentsList />
      </main>
    </div>
  );
}
