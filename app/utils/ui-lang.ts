import { cookies } from 'next/headers';
import { dirOf, type SiteLang } from './site-lang';

// שפת הממשק של Opnyx (דף הבית, התחברות, עורך, לוח בקרה), לפי הבחירה בכפתור עברית/English.
// נשמרת בעוגייה, כדי שגם השרת ידע אותה: הדף מגיע מיד בשפה הנכונה, וגם הודעות השגיאה מהשרת.
export const UI_LANG_COOKIE = 'opnyx-lang';

export async function getUiLang(): Promise<SiteLang> {
  const store = await cookies();
  return store.get(UI_LANG_COOKIE)?.value === 'en' ? 'en' : 'he';
}

/**
 * לנתיבי השרת: const t = await uiT(); t('שגיאה', 'Error')
 * override: שפה מפורשת מהבקשה (למשל חלון קביעת התור באתר עסק באנגלית, שם הגולש לא בחר שפה ב-Opnyx).
 */
export async function uiT(override?: unknown) {
  const lang: SiteLang = override === 'en' || override === 'he' ? override : await getUiLang();
  const t = (he: string, en: string) => (lang === 'en' ? en : he);
  return Object.assign(t, { lang, dir: dirOf(lang) });
}
