import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/app/utils/supabase-admin';
import { UUID_RE } from '@/app/utils/auth';
import { getClientIp, isRateLimited } from '@/app/utils/rate-limit';
import { siteLangOf, siteTextsOf, translationOf } from '@/app/utils/site-lang';
import { cleanTranslatable, translateTexts } from '@/app/utils/translate-site';
import { uiT } from '@/app/utils/ui-lang';

// כפתור השפה באתר עסק: גולש לחץ "English" (או "עברית") ולאתר עוד אין תרגום.
// מתרגמים פעם אחת בעזרת AI ושומרים באתר (auto: true), כך שהגולשים הבאים מקבלים אותו מיד ובלי עלות.
// כשבעל העסק משנה טקסטים ושומר, התרגום הישן נמחק (api/sites) ונוצר מחדש בלחיצה הבאה, כדי שלא יישאר תרגום ישן.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await uiT(new URL(req.url).searchParams.get('lang'));
  if (!UUID_RE.test(id)) return NextResponse.json({ error: t('האתר לא נמצא', 'Site not found') }, { status: 404 });

  const supabase = getSupabaseAdmin();
  const { data: site } = await supabase.from('sites').select('is_pro, content').eq('id', id).maybeSingle();
  // רק אתרים שפורסמו, ושבעל העסק לא הסתיר בהם את כפתור השפה
  if (!site || site.is_pro !== true || !site.content || site.content.hideLangSwitch === true) {
    return NextResponse.json({ error: t('האתר לא נמצא', 'Site not found') }, { status: 404 });
  }

  // כבר יש תרגום (של בעל העסק או אוטומטי): מחזירים אותו
  const existing = translationOf(site.content);
  if (existing) return NextResponse.json({ translation: existing });

  // הגבלה: כל תרגום חדש עולה קריאה ל-AI
  if (
    (await isRateLimited(`site-tr-ip:${getClientIp(req)}`, 10, 60 * 60 * 1000)) ||
    (await isRateLimited(`site-tr:${id}`, 6, 60 * 60 * 1000))
  ) {
    return NextResponse.json({ error: t('יותר מדי בקשות. נסו שוב מאוחר יותר.', 'Too many requests. Please try again later.') }, { status: 429 });
  }

  const to = siteLangOf(site.content) === 'en' ? 'he' : 'en';
  let texts;
  try {
    texts = await translateTexts(cleanTranslatable(siteTextsOf(site.content)), to);
  } catch (err) {
    console.error('Site translate error:', err);
    return NextResponse.json({ error: t('התרגום נכשל. נסו שוב.', 'The translation failed. Please try again.') }, { status: 502 });
  }
  const translation = { lang: to, texts, auto: true };

  // שומרים רק את שדה התרגום, על התוכן העדכני ביותר (ואם בינתיים נוסף תרגום, לא דורסים אותו)
  const { data: fresh } = await supabase.from('sites').select('content').eq('id', id).maybeSingle();
  if (fresh?.content && !translationOf(fresh.content)) {
    const { error } = await supabase.from('sites').update({ content: { ...fresh.content, translation } }).eq('id', id);
    if (error) console.error('Save site translation error:', error);
  }

  return NextResponse.json({ translation: { lang: to, texts } });
}
