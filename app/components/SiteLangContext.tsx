'use client';

import { createContext, useContext } from 'react';
import { dirOf, type SiteLang } from '@/app/utils/site-lang';

// השפה של אתר העסק שמוצג עכשיו. מחוץ לאתר עסק (למשל עמוד "התורים שלי" הכללי) נשארת עברית.
export const SiteLangContext = createContext<SiteLang>('he');

/** const t = useSiteT(); t('קביעת תור', 'Book now'), t.lang, t.dir */
export function useSiteT() {
  const lang = useContext(SiteLangContext);
  const t = (he: string, en: string) => (lang === 'en' ? en : he);
  return Object.assign(t, { lang, dir: dirOf(lang) });
}
