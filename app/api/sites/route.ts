import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/app/utils/supabase-admin';
import { getUserFromRequest, UUID_RE } from '@/app/utils/auth';
import { slugBase } from '@/app/utils/slug';
import { getClosures, getOverrides, getSchedule } from '@/app/utils/schedule';
import { isAboutStyle, isHeadingFont, isHeroLayout, isServicesStyle, isSiteMode, isStylePreset } from '@/app/utils/site-theme';
import { siteLangOf, siteTextsOf, translationOf } from '@/app/utils/site-lang';
import { uiT } from '@/app/utils/ui-lang';

const MAX_CONTENT_BYTES = 1_000_000;
const MAX_SITES_PER_USER = 20;

// כתובת קריאה ייחודית לאתר (/b/קצביית-דוד-ירושלים). נקבעת פעם אחת, ולא משתנה כשעורכים.
async function uniqueSlug(supabase: ReturnType<typeof getSupabaseAdmin>, content: Record<string, unknown>, excludeId?: string) {
  const base = slugBase(content);
  for (let i = 1; i <= 30; i++) {
    const candidate = i === 1 ? base : `${base}-${i}`;
    let query = supabase.from('sites').select('id').eq('content->>slug', candidate).limit(1);
    if (excludeId) query = query.neq('id', excludeId);
    const { data } = await query;
    if (!data || data.length === 0) return candidate;
  }
  return `${base}-${Math.random().toString(36).slice(2, 7)}`;
}

// יצירה או עדכון של אתר של המשתמש המחובר. סטטוס ה-Pro נקבע כאן, בשרת, לפי pro_users.
// כשבעל העסק משנה שם של שירות (למשל בתרגום האתר לאנגלית), המטפלים בצוות ממשיכים לעשות אותו שירות.
// עובד רק כשמספר השירותים לא השתנה: אז השירות במקום ה-i קיבל שם חדש.
async function renameStaffServices(supabase: ReturnType<typeof getSupabaseAdmin>, siteId: string, before: unknown, after: unknown) {
  if (!Array.isArray(before) || !Array.isArray(after) || before.length !== after.length) return;
  const renames = new Map<string, string>();
  before.forEach((s, i) => {
    const from = typeof s?.name === 'string' ? s.name : '';
    const to = typeof after[i]?.name === 'string' ? after[i].name : '';
    if (from && to && from !== to) renames.set(from, to);
  });
  if (renames.size === 0) return;
  const { data: staff } = await supabase.from('site_staff').select('id, services').eq('site_id', siteId);
  for (const row of staff ?? []) {
    if (!Array.isArray(row.services)) continue;
    const next = row.services.map((name: string) => renames.get(name) ?? name);
    if (next.some((name: string, i: number) => name !== row.services[i])) {
      await supabase.from('site_staff').update({ services: next }).eq('id', row.id);
    }
  }
}

export async function POST(req: Request) {
  const t = await uiT();
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ error: t('יש להתחבר כדי לשמור את האתר', 'Please log in to save the site') }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const { id, name, content } = body ?? {};

    if (!content || typeof content !== 'object' || Array.isArray(content)) {
      return NextResponse.json({ error: t('תוכן האתר חסר או לא תקין', 'The site content is missing or invalid') }, { status: 400 });
    }
    if (JSON.stringify(content).length > MAX_CONTENT_BYTES) {
      return NextResponse.json({ error: t('האתר גדול מדי', 'The site is too large') }, { status: 413 });
    }
    if (id !== undefined && id !== null && (typeof id !== 'string' || !UUID_RE.test(id))) {
      return NextResponse.json({ error: t('מזהה אתר לא תקין', 'Invalid site ID') }, { status: 400 });
    }

    // תמונות מוצרים: רק מהאחסון שלנו (אחרת מסירים), כדי שאי אפשר יהיה לטעון תמונה מכתובת חיצונית שרירותית
    const imagePrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/site-assets/`;
    if (Array.isArray(content.catalog)) {
      for (const category of content.catalog) {
        for (const item of Array.isArray(category?.items) ? category.items : []) {
          if (item && typeof item.image === 'string' && !item.image.startsWith(imagePrefix)) delete item.image;
        }
      }
    }

    // תמונות שירותים: גם הן רק מהאחסון שלנו
    if (Array.isArray(content.services)) {
      for (const service of content.services) {
        if (service && typeof service.image === 'string' && !service.image.startsWith(imagePrefix)) delete service.image;
      }
    }

    // קישור לביקורת בגוגל: רק כתובת https של גוגל, כדי שלא יהיה אפשר להפנות גולשים לאתר זר
    if (content.googleReviewUrl !== undefined) {
      let ok = false;
      try {
        const url = new URL(String(content.googleReviewUrl));
        ok = url.protocol === 'https:' && /(^|\.)(google\.com|g\.page|goo\.gl|g\.co)$/.test(url.hostname);
      } catch {
        ok = false;
      }
      if (!ok) delete content.googleReviewUrl;
    }

    // גלריה: רק תמונות מהאחסון שלנו, עד 24
    if (content.gallery !== undefined) {
      content.gallery = Array.isArray(content.gallery)
        ? content.gallery.filter((src: unknown) => typeof src === 'string' && src.startsWith(imagePrefix)).slice(0, 24)
        : [];
    }

    // סטוריז (מוצגים באתר הציבורי): עד 12 קבוצות, שם עד 40 תווים, עד 20 תמונות בכל אחת, ורק תמונות מהאחסון שלנו
    if (content.stories !== undefined) {
      content.stories = (Array.isArray(content.stories) ? content.stories : [])
        .map((g: unknown) => {
          const group = (g ?? {}) as { title?: unknown; images?: unknown };
          return {
            title: typeof group.title === 'string' ? group.title.trim().slice(0, 40) : '',
            images: (Array.isArray(group.images) ? group.images : [])
              .filter((src: unknown): src is string => typeof src === 'string' && src.startsWith(imagePrefix) && src.length < 500)
              .slice(0, 20),
          };
        })
        .filter((g: { images: string[] }) => g.images.length > 0)
        .slice(0, 12);
    }

    // עיצוב שבעל העסק בחר: רק ערכים מוכרים, וצבע בפורמט #rrggbb
    if (content.stylePreset !== undefined && !isStylePreset(content.stylePreset)) delete content.stylePreset;
    if (content.headingFont !== undefined && !isHeadingFont(content.headingFont)) delete content.headingFont;
    if (content.siteMode !== undefined && !isSiteMode(content.siteMode)) delete content.siteMode;
    if (content.heroLayout !== undefined && !isHeroLayout(content.heroLayout)) delete content.heroLayout;
    if (content.servicesStyle !== undefined && !isServicesStyle(content.servicesStyle)) delete content.servicesStyle;
    if (content.aboutStyle !== undefined && !isAboutStyle(content.aboutStyle)) delete content.aboutStyle;
    if (content.emailNotifications !== undefined && typeof content.emailNotifications !== 'boolean') delete content.emailNotifications;
    if (content.language !== undefined && content.language !== 'he' && content.language !== 'en') delete content.language;
    // התרגום לשפה השנייה (כפתור עברית/English באתר): נשמר רק בצורה תקינה ובשפה אחרת מהראשית
    if (content.translation !== undefined && !translationOf(content)) delete content.translation;
    if (content.hideLangSwitch !== undefined && typeof content.hideLangSwitch !== 'boolean') delete content.hideLangSwitch;
    // נגישות פיזית בעסק (מוצג בהצהרת הנגישות של האתר)
    if (content.accessibilityNote !== undefined) {
      if (typeof content.accessibilityNote === 'string') content.accessibilityNote = content.accessibilityNote.slice(0, 600);
      else delete content.accessibilityNote;
    }

    // שעות פעילות, סגירות ושינויים חד-פעמיים: נשמרים רק ערכים תקינים, ובכמות מוגבלת
    if (content.schedule !== undefined) content.schedule = getSchedule(content);
    if (content.closures !== undefined) content.closures = getClosures(content);
    if (content.overrides !== undefined) content.overrides = getOverrides(content);
    if (content.themeColor !== undefined && !(typeof content.themeColor === 'string' && /^#[0-9a-f]{6}$/i.test(content.themeColor))) {
      delete content.themeColor;
    }

    const siteName =
      (typeof name === 'string' && name.trim().slice(0, 120)) ||
      (typeof content.businessName === 'string' && content.businessName.trim().slice(0, 120)) ||
      'האתר שלי';

    const supabase = getSupabaseAdmin();

    const { data: proRow } = await supabase
      .from('pro_users')
      .select('is_active, ends_at')
      .eq('user_id', user.id)
      .maybeSingle();
    // מנוי שבוטל נשאר פעיל עד תאריך הסיום, גם אם המשימה היומית עוד לא הורידה אותו
    const isPro = proRow?.is_active === true && (!proRow.ends_at || new Date(proRow.ends_at).getTime() > Date.now());

    if (id) {
      // רשימת הביקורות המוסתרות מנוהלת רק בשרת. שמירה מהעורך לא דורסת אותה.
      const { data: existing } = await supabase
        .from('sites')
        .select('content')
        .eq('id', id)
        .eq('user_id', user.id)
        .maybeSingle();
      content.hiddenReviewIds = Array.isArray(existing?.content?.hiddenReviewIds) ? existing.content.hiddenReviewIds : [];
      // הכתובת הקריאה מנוהלת רק בשרת ולא משתנה בעריכה
      content.slug = typeof existing?.content?.slug === 'string' && existing.content.slug ? existing.content.slug : await uniqueSlug(supabase, content, id);
      content.translation = keptTranslation(existing?.content, content);
      if (!content.translation) delete content.translation;

      const { data, error } = await supabase
        .from('sites')
        .update({ name: siteName, content, is_pro: isPro })
        .eq('id', id)
        .eq('user_id', user.id)
        .select('id');

      if (error) throw error;
      if (!data || data.length === 0) {
        return NextResponse.json({ error: t('האתר לא נמצא', 'Site not found') }, { status: 404 });
      }
      await renameStaffServices(supabase, id, existing?.content?.services, content.services);
      return NextResponse.json({ id: data[0].id });
    }

    content.hiddenReviewIds = [];

    const { count } = await supabase
      .from('sites')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id);
    if ((count ?? 0) >= MAX_SITES_PER_USER) {
      return NextResponse.json({ error: t('הגעת למספר האתרים המקסימלי', 'You have reached the maximum number of sites') }, { status: 403 });
    }

    content.slug = await uniqueSlug(supabase, content);

    const { data, error } = await supabase
      .from('sites')
      .insert({ user_id: user.id, name: siteName, content, is_pro: isPro })
      .select('id')
      .single();

    if (error) throw error;
    return NextResponse.json({ id: data.id });
  } catch (err) {
    console.error('Save site error:', err);
    return NextResponse.json({ error: t('שגיאה בשמירת האתר', 'Could not save the site') }, { status: 500 });
  }
}

// התרגום לשפה השנייה (כפתור השפה באתר) בשמירה מהעורך:
// - בעל העסק תרגם עכשיו בעורך (תרגום חדש): נשמר.
// - הטקסטים או השפה הראשית השתנו: התרגום הישן נמחק, ונוצר מחדש כשגולש ילחץ על כפתור השפה.
// - שום טקסט לא השתנה: נשאר התרגום שכבר שמור (גם אם גולש יצר אותו אחרי שהעורך נפתח).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function keptTranslation(oldContent: any, newContent: any) {
  const sent = translationOf(newContent);
  const old = oldContent ? translationOf(oldContent) : null;
  if (sent && JSON.stringify(sent) !== JSON.stringify(old)) return sent;
  const sameTexts =
    !!oldContent &&
    siteLangOf(oldContent) === siteLangOf(newContent) &&
    JSON.stringify(siteTextsOf(oldContent)) === JSON.stringify(siteTextsOf(newContent));
  return sameTexts ? old ?? sent : null;
}
