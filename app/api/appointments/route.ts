import { NextResponse, after } from 'next/server';
import { mailEnabled, sendBookingEmails } from '@/app/utils/booking-mail';
import { getSupabaseAdmin } from '@/app/utils/supabase-admin';
import { UUID_RE, getUserFromRequest } from '@/app/utils/auth';
import { getClientIp, isRateLimited } from '@/app/utils/rate-limit';
import { cleanSource } from '@/app/utils/source';
import { getActiveStaff, staffForService, type StaffRow } from '@/app/utils/staff';
import { uiT } from '@/app/utils/ui-lang';
import {
  generateSlots,
  isBookingEnabled,
  israelNow,
  parseDurationMinutes,
  toMinutes,
  toTime,
} from '@/app/utils/schedule';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

type ServiceItem = { name?: string; duration?: string };

// קביעת תור מהאתר הציבורי. השרת מחליט אם השעה חוקית (ימי פעילות, חריגות, משך השירות),
// ואילוץ במסד מונע חפיפה עם תור אחר גם אם שתי בקשות הגיעו באותו רגע.
export async function POST(req: Request) {
  // השגיאות בשפה שבה הגולש רואה את האתר (lang מחלון קביעת התור)
  const t = await uiT(new URL(req.url).searchParams.get('lang'));
  try {
    if (await isRateLimited(`book:${getClientIp(req)}`, 10, 60 * 60 * 1000)) {
      return NextResponse.json({ error: t('יותר מדי ניסיונות. נסו שוב מאוחר יותר.', 'Too many attempts. Please try again later.') }, { status: 429 });
    }

    // קביעת תור דורשת חשבון לקוח, כדי שהתור יישמר ב"התורים שלי" של הלקוח בכל מכשיר
    const user = await getUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ error: t('יש להתחבר כדי לקבוע תור.', 'Please log in to book.'), needsLogin: true }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const { siteId, service, date, time, customerName, customerPhone, staffId, source, language } = body ?? {};
    // השפה שבה הלקוח ראה את האתר (כפתור עברית/English). לפיה יישלחו אליו המיילים.
    const lang = language === 'en' || language === 'he' ? language : null;

    if (typeof siteId !== 'string' || !UUID_RE.test(siteId)) {
      return NextResponse.json({ error: t('אתר לא תקין', 'Invalid site') }, { status: 400 });
    }
    if (typeof service !== 'string' || !service.trim() || service.length > 100) {
      return NextResponse.json({ error: t('נא לבחור שירות', 'Please choose a service') }, { status: 400 });
    }
    if (typeof date !== 'string' || !DATE_RE.test(date) || typeof time !== 'string' || !TIME_RE.test(time)) {
      return NextResponse.json({ error: t('תאריך או שעה לא תקינים', 'Invalid date or time') }, { status: 400 });
    }

    const name = typeof customerName === 'string' ? customerName.trim().replace(/\s+/g, ' ') : '';
    if (name.length < 2 || name.length > 60) {
      return NextResponse.json({ error: t('נא להזין שם מלא', 'Please enter your full name') }, { status: 400 });
    }

    const phone = typeof customerPhone === 'string' ? customerPhone.replace(/[^\d]/g, '') : '';
    if (phone.length < 9 || phone.length > 15) {
      return NextResponse.json({ error: t('מספר הטלפון לא תקין', 'Invalid phone number') }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();

    const { data: site } = await supabase
      .from('sites')
      .select('id, content, is_pro')
      .eq('id', siteId)
      .maybeSingle();
    if (!site) {
      return NextResponse.json({ error: t('האתר לא נמצא', 'Site not found') }, { status: 404 });
    }
    // קביעת תורים היא חלק ממסלול Pro: אתר שלא שולם עליו לא מקבל תורים
    if (site.is_pro !== true) {
      return NextResponse.json({ error: t('האתר עדיין לא פורסם', 'The site is not published yet') }, { status: 403 });
    }
    if (!isBookingEnabled(site.content)) {
      return NextResponse.json({ error: t('קביעת תורים לא פעילה באתר הזה', 'Booking is not available on this site') }, { status: 403 });
    }

    // משך השירות נקבע לפי האתר, לא לפי מה שהדפדפן שולח
    const services: ServiceItem[] = Array.isArray(site.content?.services) ? site.content.services : [];
    const selected = services.find((s) => s.name === service.trim());
    if (!selected) {
      return NextResponse.json({ error: t('השירות לא נמצא', 'Service not found') }, { status: 400 });
    }
    const duration = parseDurationMinutes(selected.duration);

    const now = israelNow();
    const startMin = toMinutes(time);
    if (date < now.date || (date === now.date && startMin <= now.minutes)) {
      return NextResponse.json({ error: t('המועד שבחרת כבר עבר', 'The time you chose has already passed') }, { status: 400 });
    }

    // שעה חוקית: לפי אורך השירות, או מיד כשתור אחר באותו יום נגמר (חפיפה עצמה נחסמת במסד)
    const { data: dayEnds } = await supabase
      .from('appointments')
      .select('ends_at')
      .eq('site_id', siteId)
      .gte('starts_at', `${date}T00:00:00`)
      .lt('starts_at', `${date}T23:59:59`);
    const ends = (dayEnds ?? []).filter((r) => r.ends_at).map((r) => toMinutes(String(r.ends_at).slice(11, 16)));
    if (!generateSlots(site.content, date, duration, ends).includes(time)) {
      return NextResponse.json({ error: t('העסק לא פעיל בשעה הזו. אנא בחרו שעה אחרת.', 'The business is closed at this time. Please choose another time.') }, { status: 400 });
    }

    // עסק עם צוות: התור משויך למטפל שעושה את השירות. בלי צוות, האתר עובד כמו תמיד.
    const staff = await getActiveStaff(supabase, siteId);
    let candidates: StaffRow[] | null = null;
    if (staff.length > 0) {
      candidates = staffForService(staff, service.trim());
      if (typeof staffId === 'string' && staffId && staffId !== 'any') {
        candidates = candidates.filter((s) => s.id === staffId);
      }
      if (candidates.length === 0) {
        return NextResponse.json({ error: t('אין מטפל שעושה את השירות הזה. אנא בחרו שירות או מטפל אחר.', 'No staff member offers this service. Please choose another service or staff member.') }, { status: 400 });
      }
      // "ללא העדפה": קודם המטפל עם הכי מעט תורים באותו יום, כדי לפזר את העבודה
      if (candidates.length > 1) {
        const { data: dayRows } = await supabase
          .from('appointments')
          .select('staff_id')
          .in('staff_id', candidates.map((c) => c.id))
          .gte('starts_at', `${date}T00:00:00`)
          .lt('starts_at', `${date}T23:59:59`);
        const load = new Map<string, number>();
        for (const r of dayRows ?? []) load.set(r.staff_id, (load.get(r.staff_id) ?? 0) + 1);
        candidates = [...candidates].sort((x, y) => (load.get(x.id) ?? 0) - (load.get(y.id) ?? 0));
      }
    }

    const base: Record<string, string> = {
      site_id: siteId,
      customer_name: name,
      customer_phone: phone,
      customer_user_id: user.id,
      date: `${date} בשעה ${time} (${service.trim()})`,
      slot_key: `${date} ${time}`,
      starts_at: `${date}T${time}:00`,
      ends_at: `${date}T${toTime(startMin + duration)}:00`,
    };

    // מנסים מטפל אחרי מטפל. אילוץ במסד מבטיח שאי אפשר לתפוס את אותה שעה אצל אותו מטפל פעמיים.
    let data: { id: string; token: string } | null = null;
    let chosen: StaffRow | null = null;
    for (const candidate of candidates ?? [null]) {
      const { data: row, error } = await supabase
        .from('appointments')
        .insert(candidate ? { ...base, staff_id: candidate.id } : base)
        .select('id, token')
        .single();
      if (!error) {
        data = row;
        chosen = candidate;
        break;
      }
      // 23P01 = חפיפה עם תור אחר, 23505 = אותה שעת התחלה: מנסים את המטפל הבא
      if (error.code !== '23P01' && error.code !== '23505') throw error;
    }

    if (!data) {
      return NextResponse.json({ error: t('השעה הזו כבר תפוסה. אנא בחרו שעה אחרת.', 'This time is already taken. Please choose another time.') }, { status: 409 });
    }

    // מקור ההגעה לסטטיסטיקות. אם העמודה עוד לא קיימת (SQL לא הורץ), מתעלמים בשקט.
    const cleanSrc = cleanSource(source);
    if (cleanSrc) await supabase.from('appointments').update({ source: cleanSrc }).eq('id', data.id);
    // השפה של הלקוח. אם עמודת language עוד לא נוספה למסד, מתעלמים בשקט.
    if (lang) await supabase.from('appointments').update({ language: lang }).eq('id', data.id);

    // המיילים נשלחים אחרי התשובה, כדי שהלקוח לא יחכה להם
    after(() =>
      sendBookingEmails({
        type: 'new',
        by: 'customer',
        siteId,
        customerName: name,
        customerPhone: phone,
        customerUserId: user.id,
        staffId: chosen?.id,
        date: base.date,
        token: data.token,
        lang,
      })
    );

    return NextResponse.json({ id: data.id, token: data.token, duration, staffName: chosen?.name ?? null, emailConfirmation: mailEnabled() });
  } catch (err) {
    console.error('Book appointment error:', err);
    return NextResponse.json({ error: t('שגיאה בקביעת התור', 'Could not book the appointment') }, { status: 500 });
  }
}
