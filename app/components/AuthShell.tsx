'use client';

import Link from 'next/link';
import Logo from './Logo';
import '../ui.css';
import { homeBodyFont } from '../fonts';
import { useUiT } from './SiteLangContext';
import LangSwitch from './LangSwitch';

export function MailIcon() {
  return (
    <svg className="auth-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="M3.5 7.5 12 13l8.5-5.5" />
    </svg>
  );
}

// מעטפת משותפת לדפי הכניסה (התחברות, שחזור סיסמה, סיסמה חדשה): אותו ציור ירוק כמו דף הבית.
// בדסקטופ מוצג לצד הטופס חלון הראווה עם אתר הדוגמה של המספרה, כדי שיהיה ברור מה מקבלים.
export default function AuthShell({ children }: { children: React.ReactNode }) {
  const t = useUiT();
  return (
    <div dir={t.dir} lang={t.lang} className={`ui auth ${homeBodyFont.variable}`}>
      <div className="auth-main">
        <div className="auth-top">
          <Link href="/" className="auth-logo" aria-label={t('Opnyx, דף הבית', 'Opnyx, home')}>
            <Logo size={36} accent="var(--u-blue)" />
          </Link>
          <LangSwitch />
        </div>
        <div className="auth-box">{children}</div>
      </div>
      <aside className="auth-panel" aria-hidden="true">
        <span className="auth-window">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/home/salon.jpg" alt="" width={560} height={1120} />
        </span>
        <div className="auth-panel-text">
          <h2>{t('לכל עסק מגיע חלון ראווה', 'Every business deserves a shop window')}</h2>
          <p>{t('ה-AI שלנו מתאים את העיצוב והתמונות בדיוק למקצוע שלך.', 'Our AI matches the design and photos to your exact trade.')}</p>
        </div>
      </aside>
    </div>
  );
}
