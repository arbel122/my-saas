// מראה האתר לפי תחום העסק. כך מספרה, משרד עורכי דין וקצביה לא נראים אותו דבר.
// משמש גם את האתר הציבורי (SiteView) וגם את העורך (create), כדי שמה שרואים בעריכה הוא מה שהלקוחות רואים.

export type SitePreset = 'beauty' | 'professional' | 'food' | 'trades' | 'fitness' | 'general';

export type SiteLook = {
  preset: SitePreset;
  /** מחלקת גופן לכותרות */
  heading: string;
  /** רדיוס כרטיסים */
  card: string;
  /** רדיוס תמונת הפתיחה */
  hero: string;
  /** רדיוס כפתורים */
  button: string;
  /** יישור טקסט הפתיחה */
  heroAlign: 'center' | 'start';
  /** כמה צבע המותג נמהל ברקעים בהירים (0-1) */
  tint: number;
};

const KEYWORDS: Array<[SitePreset, RegExp]> = [
  ['professional', /עורך דין|עורכת דין|עו"ד|משרד|רואה חשבון|רו"ח|יועץ|יועצת|ייעוץ|נוטריון|תיווך|ביטוח|אדריכל|פסיכולוג|מס הכנסה|הנהלת חשבונות|משפט/],
  ['beauty', /מספר|שיער|קוסמט|ציפורנ|איפור|יופי|ספא|עיסוי|מניקור|פדיקור|גבות|קליניק|טיפוח|הסרת שיער/],
  ['food', /קצב|מאפי|מסעד|קפה|בשר|קונדיטור|קייטרינג|פיצ|אוכל|שף|בר |מזון|ירקות|דגים|חלב/],
  ['trades', /שיפוצ|אינסטלצ|חשמל|מזגנ|שרברב|מנעולן|הובלות|ניקיון|גינון|צבעי|נגר|טכנאי|תיקונ|גגות|איטום|הדברה|שירותים לבית/],
  ['fitness', /כושר|אימון|מאמן|יוגה|פילאטיס|ספורט|קרוספיט|ריצה|אומנויות לחימה/],
];

export function detectPreset(siteData: any): SitePreset {
  const text = [siteData?.industry, siteData?.businessName, ...(siteData?.services ?? []).map((s: any) => s?.name)].filter(Boolean).join(' ');
  for (const [preset, re] of KEYWORDS) if (re.test(text)) return preset;
  return 'general';
}

const SERIF = 'font-[family-name:var(--font-serif-he)]';
const DISPLAY = 'font-[family-name:var(--font-display-he)]';
const BOLD = 'font-[family-name:var(--font-bold-he)]';
const BODY = 'font-[family-name:var(--font-body-he)]';

const LOOKS: Record<SitePreset, Omit<SiteLook, 'preset'>> = {
  beauty: { heading: `${SERIF} font-medium`, card: 'rounded-3xl', hero: 'rounded-[2rem]', button: 'rounded-full', heroAlign: 'center', tint: 0.07 },
  professional: { heading: `${SERIF} font-bold`, card: 'rounded-md', hero: 'rounded-lg', button: 'rounded-md', heroAlign: 'start', tint: 0.04 },
  food: { heading: `${DISPLAY}`, card: 'rounded-xl', hero: 'rounded-2xl', button: 'rounded-xl', heroAlign: 'center', tint: 0.09 },
  trades: { heading: `${BOLD} font-extrabold`, card: 'rounded-lg', hero: 'rounded-xl', button: 'rounded-lg', heroAlign: 'start', tint: 0.06 },
  fitness: { heading: `${BOLD} font-extrabold`, card: 'rounded-xl', hero: 'rounded-xl', button: 'rounded-lg', heroAlign: 'start', tint: 0.08 },
  general: { heading: `${BODY} font-extrabold`, card: 'rounded-2xl', hero: 'rounded-3xl', button: 'rounded-full', heroAlign: 'center', tint: 0.06 },
};

// סגנונות שבעל העסק יכול לבחור בעצמו בעורך (במקום הזיהוי האוטומטי לפי התחום)
export const STYLE_OPTIONS: Array<{ id: SitePreset; label: string; hint: string }> = [
  { id: 'general', label: 'נקי ומודרני', hint: 'מאוזן, מתאים לכל עסק' },
  { id: 'beauty', label: 'רך ואלגנטי', hint: 'פינות עגולות, כותרות קלאסיות' },
  { id: 'professional', label: 'רשמי', hint: 'קווים ישרים, טקסט בצד' },
  { id: 'food', label: 'חם ונועז', hint: 'כותרות עבות, רקע חם' },
  { id: 'trades', label: 'חזק ופשוט', hint: 'כותרות כבדות, פינות קטנות' },
  { id: 'fitness', label: 'אנרגטי', hint: 'כותרות כבדות, צבע בולט' },
];

// גופני כותרות לבחירה. כל אחד מהם תומך בעברית.
export type HeadingFont = 'serif' | 'display' | 'bold' | 'clean';
export const FONT_OPTIONS: Array<{ id: HeadingFont; label: string; className: string }> = [
  { id: 'serif', label: 'קלאסי', className: `${SERIF} font-bold` },
  { id: 'display', label: 'עגול ועבה', className: DISPLAY },
  { id: 'bold', label: 'חזק', className: `${BOLD} font-extrabold` },
  { id: 'clean', label: 'נקי', className: `${BODY} font-extrabold` },
];

export const isStylePreset = (v: unknown): v is SitePreset => STYLE_OPTIONS.some((o) => o.id === v);
export const isHeadingFont = (v: unknown): v is HeadingFont => FONT_OPTIONS.some((o) => o.id === v);

// בחירה של בעל העסק גוברת על הזיהוי האוטומטי לפי התחום
export function siteLook(siteData: any): SiteLook {
  const chosen: unknown = siteData?.stylePreset;
  const preset: SitePreset = isStylePreset(chosen) ? chosen : detectPreset(siteData);
  const look: SiteLook = { preset, ...LOOKS[preset] };
  const font = FONT_OPTIONS.find((f) => f.id === siteData?.headingFont);
  if (font) look.heading = font.className;
  return look;
}

// גופן הגוף של האתר
export const SITE_BODY_FONT = BODY;

// מראה האתר: בהיר (ברירת מחדל) או כהה ויוקרתי, ופתיחה בכרטיס או תמונה על כל המסך
export type SiteMode = 'light' | 'dark';
export type HeroLayout = 'card' | 'full' | 'split';
export const isSiteMode = (v: unknown): v is SiteMode => v === 'light' || v === 'dark';
export const isHeroLayout = (v: unknown): v is HeroLayout => v === 'card' || v === 'full' || v === 'split';
export const siteModeOf = (siteData: any): SiteMode => (siteData?.siteMode === 'dark' ? 'dark' : 'light');
export const heroLayoutOf = (siteData: any): HeroLayout => (isHeroLayout(siteData?.heroLayout) ? siteData.heroLayout : 'card');

// סגנון לחלק השירותים ולחלק האודות
export type ServicesStyle = 'list' | 'cards' | 'menu';
export type AboutStyle = 'split' | 'centered';
export const isServicesStyle = (v: unknown): v is ServicesStyle => v === 'list' || v === 'cards' || v === 'menu';
export const isAboutStyle = (v: unknown): v is AboutStyle => v === 'split' || v === 'centered';
export const servicesStyleOf = (siteData: any): ServicesStyle => (isServicesStyle(siteData?.servicesStyle) ? siteData.servicesStyle : 'list');
export const aboutStyleOf = (siteData: any): AboutStyle => (isAboutStyle(siteData?.aboutStyle) ? siteData.aboutStyle : 'split');

// צבעי מותג שה-AI יכול לבחור מהם ביצירת אתר (מגוונים, וכולם עובדים עם טקסט לבן על כפתור)
export const DESIGN_COLORS = ['#2563eb', '#1e3a8a', '#0f766e', '#0891b2', '#16a34a', '#4d7c0f', '#b08d57', '#b45309', '#ea580c', '#dc2626', '#9f1239', '#be185d', '#7c3aed', '#111827'];

// הרקע של המצב הכהה (חום-שחור חם, מתאים להדגשה בזהב או בכל צבע אחר). זהה לערך ב-site.css.
export const DARK_BG = '#14110f';

// גוון הרקע של חלקים מודגשים, לפי המצב: בבהיר מערבבים את צבע המותג עם לבן, בכהה עם הרקע הכהה
export function sectionTint(hex: string | undefined, amount: number, mode: SiteMode): string {
  if (mode === 'light') return tintColor(hex, amount);
  const m = /^#?([0-9a-f]{6})$/i.exec((hex || '').trim());
  const base = parseInt(DARK_BG.slice(1), 16);
  const bg = [(base >> 16) & 255, (base >> 8) & 255, base & 255];
  if (!m) return '#1d1916';
  const n = parseInt(m[1], 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const k = Math.min(0.25, amount * 1.6);
  return '#' + c.map((v, i) => Math.round(bg[i] + (v - bg[i]) * k).toString(16).padStart(2, '0')).join('');
}

// מערבב את צבע המותג עם לבן, לרקע בהיר עם גוון של העסק במקום אפור גנרי
export function tintColor(hex: string | undefined, amount: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex || '').trim());
  if (!m) return '#f8fafc';
  const n = parseInt(m[1], 16);
  const mix = (c: number) => Math.round(255 - (255 - c) * amount);
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => mix(c).toString(16).padStart(2, '0')).join('');
}
