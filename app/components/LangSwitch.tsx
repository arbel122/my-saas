'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { useUiT } from './SiteLangContext';

// כפתור עברית/English לממשק של Opnyx. שומר את הבחירה בעוגייה לשנה, ומרענן את הדף מהשרת בשפה החדשה.
export default function LangSwitch({ className = '' }: { className?: string }) {
  const t = useUiT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const next = t.lang === 'en' ? 'he' : 'en';

  const switchLang = () => {
    document.cookie = `opnyx-lang=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    startTransition(() => router.refresh());
  };

  return (
    <button
      type="button"
      onClick={switchLang}
      disabled={pending}
      lang={next}
      aria-label={next === 'en' ? 'Switch to English' : 'מעבר לעברית'}
      className={className || 'text-sm font-bold px-3 py-1.5 rounded-full border border-gray-300 text-gray-700 hover:bg-gray-100 disabled:opacity-60'}
    >
      {next === 'en' ? 'English' : 'עברית'}
    </button>
  );
}
