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
export const STYLE_OPTIONS: Array<{ id: SitePreset; label: string; hint: string; labelEn: string; hintEn: string }> = [
  { id: 'general', label: 'נקי ומודרני', hint: 'מאוזן, מתאים לכל עסק', labelEn: 'Clean and modern', hintEn: 'Balanced, suits any business' },
  { id: 'beauty', label: 'רך ואלגנטי', hint: 'פינות עגולות, כותרות קלאסיות', labelEn: 'Soft and elegant', hintEn: 'Round corners, classic headings' },
  { id: 'professional', label: 'רשמי', hint: 'קווים ישרים, טקסט בצד', labelEn: 'Formal', hintEn: 'Straight lines, text to the side' },
  { id: 'food', label: 'חם ונועז', hint: 'כותרות עבות, רקע חם', labelEn: 'Warm and bold', hintEn: 'Thick headings, warm background' },
  { id: 'trades', label: 'חזק ופשוט', hint: 'כותרות כבדות, פינות קטנות', labelEn: 'Strong and simple', hintEn: 'Heavy headings, small corners' },
  { id: 'fitness', label: 'אנרגטי', hint: 'כותרות כבדות, צבע בולט', labelEn: 'Energetic', hintEn: 'Heavy headings, striking color' },
];

// גופני כותרות לבחירה. כל אחד מהם תומך בעברית.
export type HeadingFont = 'serif' | 'display' | 'bold' | 'clean';
export const FONT_OPTIONS: Array<{ id: HeadingFont; label: string; labelEn: string; className: string }> = [
  { id: 'serif', label: 'קלאסי', labelEn: 'Classic', className: `${SERIF} font-bold` },
  { id: 'display', label: 'עגול ועבה', labelEn: 'Round and thick', className: DISPLAY },
  { id: 'bold', label: 'חזק', labelEn: 'Strong', className: `${BOLD} font-extrabold` },
  { id: 'clean', label: 'נקי', labelEn: 'Clean', className: `${BODY} font-extrabold` },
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

// פלטת צבעי המותג. נבנתה ב-OKLCH: כל צבע נושא טקסט לבן בכפתור בניגודיות AA (לפחות 4.6:1) בלי שהאתר
// יצטרך להכהות אותו, הגוונים פרוסים סביב כל הגלגל, ויש גם גוונים עמוקים ונייטרליים. רשימה מסודרת לפי גוון.
// light=true: צבע בהיר מספיק לשמש הדגשה גם על הרקע הכהה (בצבעים העמוקים הכפתור כמעט נבלע ברקע הכהה).
export const BRAND_SWATCHES: Array<{ hex: string; name: string; light: boolean }> = [
  { hex: '#ce312e', name: 'אדום', light: true },
  { hex: '#b05926', name: 'כתום', light: true },
  { hex: '#8f6e39', name: 'זהב', light: true },
  { hex: '#747833', name: 'זית', light: true },
  { hex: '#318343', name: 'ירוק', light: true },
  { hex: '#2a8175', name: 'טורקיז', light: true },
  { hex: '#246078', name: 'פטרול', light: false },
  { hex: '#2570d9', name: 'כחול', light: true },
  { hex: '#6462d6', name: 'אינדיגו', light: true },
  { hex: '#9343d8', name: 'סגול', light: true },
  { hex: '#843b76', name: 'שזיף', light: false },
  { hex: '#c72f6c', name: 'ורוד', light: true },
  { hex: '#782834', name: 'בורדו', light: false },
  { hex: '#1b3e83', name: 'כחול כהה', light: false },
  { hex: '#255333', name: 'ירוק יער', light: false },
  { hex: '#614634', name: 'חום', light: false },
  { hex: '#687685', name: 'אפור-כחול', light: true },
  { hex: '#2a2e35', name: 'פחם', light: false },
];

// צבעים שה-AI יכול לבחור מהם ביצירת אתר, ואלה שמתאימים למצב הכהה
export const DESIGN_COLORS = BRAND_SWATCHES.map((s) => s.hex);
export const DARK_MODE_COLORS = BRAND_SWATCHES.filter((s) => s.light).map((s) => s.hex);
// הצבעים שמוצגים בפס הצבעים התחתון בעורך (השאר בחלון "עיצוב")
export const QUICK_SWATCHES = ['#2570d9', '#ce312e', '#318343', '#2a8175', '#8f6e39', '#9343d8', '#c72f6c', '#2a2e35'];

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
