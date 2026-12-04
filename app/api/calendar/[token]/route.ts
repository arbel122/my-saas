import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/app/utils/supabase-admin';
import { UUID_RE } from '@/app/utils/auth';
import { getClientIp, isRateLimited } from '@/app/utils/rate-limit';
import { googleCalendarUrl, icsFile, serviceFromDate, type CalendarEvent } from '@/app/utils/calendar';
import { siteOrigin } from '@/app/utils/public-site';
import { siteLangOf } from '@/app/utils/site-lang';
import { uiT } from '@/app/utils/ui-lang';

type Ctx = { params: Promise<{ token: string }> };

// הוספת תור ליומן לפי המזהה האקראי של התור (מהמייל או מהאתר).
// ?type=google מפנה ל-Google Calendar; בלי type מוחזר קובץ ics (אייפון, Outlook).
// הקובץ כולל רק את העסק, השירות, המועד והכתובת: בלי שם הלקוח ובלי הטלפון.
export async function GET(req: Request, { params }: Ctx) {
  const t = await uiT();
  const { token } = await params;
  if (!UUID_RE.test(token)) return NextResponse.json({ error: t('התור לא נמצא', 'Appointment not found') }, { status: 404 });
  if (await isRateLimited(`cal:${getClientIp(req)}`, 60, 60 * 60 * 1000)) {
    return NextResponse.json({ error: t('יותר מדי בקשות', 'Too many requests') }, { status: 429 });
  }

  const supabase = getSupabaseAdmin();
  const { data: appt } = await supabase.from('appointments').select('site_id, date, starts_at, ends_at').eq('token', token).maybeSingle();
  if (!appt?.starts_at || !appt.ends_at) return NextResponse.json({ error: t('התור לא נמצא', 'Appointment not found') }, { status: 404 });
  const { data: site } = await supabase.from('sites').select('name, content').eq('id', appt.site_id).maybeSingle();

  const business = String(site?.content?.businessName || site?.name || 'העסק').slice(0, 80);
  const location = typeof site?.content?.location === 'string' ? site.content.location.slice(0, 200) : '';
  const event: CalendarEvent = {
    uid: token,
    title: `${serviceFromDate(appt.date)} - ${business}`,
    start: String(appt.starts_at),
    end: String(appt.ends_at),
    location,
    details: `${siteLangOf(site?.content) === 'en' ? 'To cancel or for details' : 'לביטול או לפרטים'}: ${siteOrigin()}/my-appointments`,
  };

  if (new URL(req.url).searchParams.get('type') === 'google') {
    return NextResponse.redirect(googleCalendarUrl(event), 302);
  }
  return new NextResponse(icsFile(event), {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': 'inline; filename="opnyx-appointment.ics"',
      'cache-control': 'no-store',
    },
  });
}
