'use client';

import { createContext, useContext } from 'react';
import { dirOf, type SiteLang } from '@/app/utils/site-lang';

// השפה שמוצגת עכשיו. ברמת האתר כולו: שפת הממשק של Opnyx (הכפתור עברית/English).
// בתוך אתר של עסק, SiteView עוטף בשפה של האתר הזה, וזו גוברת.
export const SiteLangContext = createContext<SiteLang>('he');

/** const t = useSiteT(); t('קביעת תור', 'Book now'), t.lang, t.dir */
export function useSiteT() {
  const lang = useContext(SiteLangContext);
  const t = (he: string, en: string) => (lang === 'en' ? en : he);
  return Object.assign(t, { lang, dir: dirOf(lang) });
}

/** אותו דבר, בשם שמתאים לדפים של Opnyx עצמו */
export const useUiT = useSiteT;

export function LangProvider({ lang, children }: { lang: SiteLang; children: React.ReactNode }) {
  return <SiteLangContext.Provider value={lang}>{children}</SiteLangContext.Provider>;
}
