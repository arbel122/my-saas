// שפת אתר העסק: עברית (ברירת מחדל) או אנגלית. קוד טהור, משותף לשרת ולדפדפן.

export type SiteLang = 'he' | 'en';

export function siteLangOf(content: unknown): SiteLang {
  return (content as { language?: unknown } | null)?.language === 'en' ? 'en' : 'he';
}

export function dirOf(lang: SiteLang): 'rtl' | 'ltr' {
  return lang === 'en' ? 'ltr' : 'rtl';
}

/** בוחר את הטקסט לפי השפה: tr(lang, 'עברית', 'English') */
export function tr(lang: SiteLang, he: string, en: string): string {
  return lang === 'en' ? en : he;
}

// ===== אתר בשתי שפות: כפתור עברית/English לגולשים =====
// בתוכן האתר נשמר תרגום אחד לשפה השנייה: content.translation = { lang, texts }.
// שמות השירותים המקוריים נשארים "המפתח" של התור (זמינות, אנשי צוות), והתרגום רק מוצג.

export const TRANSLATED_FIELDS = ['businessName', 'heroTitle', 'heroSubtitle', 'aboutText', 'location', 'contactText', 'bookingTitle', 'bookingText'] as const;

export type SiteTexts = {
  [K in (typeof TRANSLATED_FIELDS)[number]]?: string;
} & {
  services?: Array<{ name?: string; description?: string; price?: string; duration?: string }>;
  catalog?: Array<{ name?: string; items?: Array<{ name?: string; description?: string; price?: string }> }>;
};

export type SiteTranslation = { lang: SiteLang; texts: SiteTexts };

type AnyContent = Record<string, any>;

/** התרגום השמור לשפה השנייה, אם יש כזה (ורק אם הוא באמת בשפה אחרת מהשפה הראשית) */
export function translationOf(content: unknown): SiteTranslation | null {
  const t = (content as AnyContent | null)?.translation;
  if (!t || typeof t !== 'object' || (t.lang !== 'he' && t.lang !== 'en') || !t.texts || typeof t.texts !== 'object') return null;
  if (t.lang === siteLangOf(content)) return null;
  return { lang: t.lang, texts: t.texts };
}

/** השפות שהגולש יכול לבחור באתר: הראשית, ואם יש תרגום גם השנייה */
export function siteLangsOf(content: unknown): SiteLang[] {
  const main = siteLangOf(content);
  const t = translationOf(content);
  return t ? [main, t.lang] : [main];
}

const textOr = (value: unknown, fallback: unknown) => (typeof value === 'string' && value.trim() ? value : fallback);

/**
 * התוכן כפי שמוצג בשפה שנבחרה. בשפה הראשית: התוכן כמו שהוא.
 * בכל שירות נשמר bookingName = השם המקורי, ואותו שולחים בקביעת התור.
 */
export function contentInLang<T extends AnyContent>(content: T, lang: SiteLang): T {
  const t = translationOf(content);
  if (!t || t.lang !== lang) return content;
  const out: AnyContent = { ...content, language: lang };
  for (const key of TRANSLATED_FIELDS) out[key] = textOr(t.texts[key], content[key]);
  if (Array.isArray(content.services)) {
    out.services = content.services.map((s: AnyContent, i: number) => {
      const x = t.texts.services?.[i] ?? {};
      return { ...s, bookingName: s?.name, name: textOr(x.name, s?.name), description: textOr(x.description, s?.description), price: textOr(x.price, s?.price), duration: textOr(x.duration, s?.duration) };
    });
  }
  if (Array.isArray(content.catalog)) {
    out.catalog = content.catalog.map((c: AnyContent, ci: number) => {
      const xc = t.texts.catalog?.[ci] ?? {};
      return {
        ...c,
        name: textOr(xc.name, c?.name),
        items: (Array.isArray(c?.items) ? c.items : []).map((item: AnyContent, ii: number) => {
          const xi = xc.items?.[ii] ?? {};
          return { ...item, name: textOr(xi.name, item?.name), description: textOr(xi.description, item?.description), price: textOr(xi.price, item?.price) };
        }),
      };
    });
  }
  return out as T;
}

/** שם השירות בשפה שנבחרה (לפי השם המקורי). אם אין תרגום: השם המקורי. */
export function serviceNameIn(content: unknown, name: string, lang: SiteLang): string {
  const t = translationOf(content);
  if (!t || t.lang !== lang) return name;
  const services = (content as AnyContent)?.services;
  if (!Array.isArray(services)) return name;
  const i = services.findIndex((s: AnyContent) => s?.name === name);
  const translated = i >= 0 ? t.texts.services?.[i]?.name : undefined;
  return typeof translated === 'string' && translated.trim() ? translated : name;
}

/**
 * טקסט התור ("2026-12-10 בשעה 11:30 (תספורת)") בשפה שנבחרה: "at" באנגלית ושם השירות המתורגם.
 * מקבל גם את הצורה שכבר עברה עיצוב תאריך (10/12/2026 בשעה ...).
 */
export function apptTextIn(text: string, content: unknown, lang: SiteLang): string {
  let out = text || '';
  const m = /\(([^()]*)\)\s*$/.exec(out);
  if (m) out = out.slice(0, m.index) + `(${serviceNameIn(content, m[1], lang)})`;
  return lang === 'en' ? out.replace(' בשעה ', ' at ') : out.replace(/ at (\d)/, ' בשעה $1');
}

/** הטקסטים של האתר בשפה הראשית, באותה צורה כמו בתרגום */
export function siteTextsOf(content: AnyContent): SiteTexts {
  const out: SiteTexts = {};
  for (const key of TRANSLATED_FIELDS) if (typeof content[key] === 'string') out[key] = content[key];
  out.services = (Array.isArray(content.services) ? content.services : []).map((s: AnyContent) => ({ name: s?.name ?? '', description: s?.description ?? '', price: s?.price ?? '', duration: s?.duration ?? '' }));
  out.catalog = (Array.isArray(content.catalog) ? content.catalog : []).map((c: AnyContent) => ({
    name: c?.name ?? '',
    items: (Array.isArray(c?.items) ? c.items : []).map((i: AnyContent) => ({ name: i?.name ?? '', description: i?.description ?? '', price: i?.price ?? '' })),
  }));
  return out;
}

/** מחליף את הטקסטים הראשיים של האתר בטקסטים אחרים (למשל אחרי החלפת השפה הראשית) */
export function withTexts<T extends AnyContent>(content: T, texts: SiteTexts): Partial<T> {
  const out: AnyContent = {};
  for (const key of TRANSLATED_FIELDS) if (texts[key] !== undefined) out[key] = textOr(texts[key], content[key]);
  if (Array.isArray(content.services)) {
    out.services = content.services.map((s: AnyContent, i: number) => {
      const x = texts.services?.[i] ?? {};
      return { ...s, name: textOr(x.name, s?.name), description: textOr(x.description, s?.description), price: textOr(x.price, s?.price), duration: textOr(x.duration, s?.duration) };
    });
  }
  if (Array.isArray(content.catalog)) {
    out.catalog = content.catalog.map((c: AnyContent, ci: number) => {
      const xc = texts.catalog?.[ci] ?? {};
      return {
        ...c,
        name: textOr(xc.name, c?.name),
        items: (Array.isArray(c?.items) ? c.items : []).map((item: AnyContent, ii: number) => {
          const xi = xc.items?.[ii] ?? {};
          return { ...item, name: textOr(xi.name, item?.name), description: textOr(xi.description, item?.description), price: textOr(xi.price, item?.price) };
        }),
      };
    });
  }
  return out as Partial<T>;
}

/** השפה שבה הלקוח קבע את התור (עמודת language), אם נשמרה */
export function apptLangOf(row: unknown): SiteLang | null {
  const v = (row as { language?: unknown } | null)?.language;
  return v === 'he' || v === 'en' ? v : null;
}
