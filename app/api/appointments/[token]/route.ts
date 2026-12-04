import { NextResponse, after } from 'next/server';
import { sendBookingEmails } from '@/app/utils/booking-mail';
import { getSupabaseAdmin } from '@/app/utils/supabase-admin';
import { UUID_RE } from '@/app/utils/auth';
import { getClientIp, isRateLimited } from '@/app/utils/rate-limit';
import { hasStarted } from '@/app/utils/schedule';
import { apptLangOf, siteLangOf } from '@/app/utils/site-lang';
import { denyIfNotOwner } from '@/app/utils/appointment-access';
import { uiT } from '@/app/utils/ui-lang';

type Ctx = { params: Promise<{ token: string }> };

async function findByToken(token: string) {
  const { data } = await getSupabaseAdmin()
    .from('appointments')
    // * ולא רשימת עמודות: כך זה עובד גם לפני שנוספה עמודת language
    .select('*')
    .eq('token', token)
    .maybeSingle();
  return data;
}

// פרטי התור לפי המזהה האקראי מהקישור (ביטול / ביקורת).
export async function GET(req: Request, { params }: Ctx) {
  const t = await uiT();
  const { token } = await params;
  if (!UUID_RE.test(token)) {
    return NextResponse.json({ error: t('התור לא נמצא', 'Appointment not found') }, { status: 404 });
  }
  if (await isRateLimited(`appt-get:${getClientIp(req)}`, 60, 60 * 60 * 1000)) {
    return NextResponse.json({ error: t('יותר מדי ניסיונות', 'Too many attempts') }, { status: 429 });
  }

  const appointment = await findByToken(token);
  if (!appointment) {
    return NextResponse.json({ error: t('התור לא נמצא', 'Appointment not found') }, { status: 404 });
  }
  const denied = await denyIfNotOwner(req, appointment);
  if (denied) return denied;

  const supabase = getSupabaseAdmin();
  const [{ data: site }, { data: review }] = await Promise.all([
    supabase.from('sites').select('name, content').eq('id', appointment.site_id).maybeSingle(),
    supabase.from('reviews').select('id').eq('appointment_id', appointment.id).limit(1),
  ]);

  return NextResponse.json({
    customerName: appointment.customer_name,
    date: appointment.date,
    siteName: site?.content?.businessName || site?.name || null,
    // השפה שבה הלקוח קבע את התור (או השפה של אתר העסק), כדי שעמוד הביקורת יוצג באותה שפה
    language: apptLangOf(appointment) ?? siteLangOf(site?.content),
    // קישור לביקורת בגוגל, אם בעל העסק הגדיר (נבדק ונשמר רק לכתובות גוגל)
    googleReviewUrl: typeof site?.content?.googleReviewUrl === 'string' ? site.content.googleReviewUrl : null,
    reviewed: !!review && review.length > 0,
    // ביקורת אפשרית רק אחרי שהתור התקיים, וביטול רק לפניו
    canReview: hasStarted(appointment.starts_at),
    canCancel: !hasStarted(appointment.starts_at),
  });
}

// ביטול תור לפי המזהה האקראי מהקישור.
export async function DELETE(req: Request, { params }: Ctx) {
  const t = await uiT();
  const { token } = await params;
  if (!UUID_RE.test(token)) {
    return NextResponse.json({ error: t('התור לא נמצא', 'Appointment not found') }, { status: 404 });
  }
  if (await isRateLimited(`appt-del:${getClientIp(req)}`, 20, 60 * 60 * 1000)) {
    return NextResponse.json({ error: t('יותר מדי ניסיונות', 'Too many attempts') }, { status: 429 });
  }

  const supabase = getSupabaseAdmin();

  // תור שנכתבה עליו ביקורת כבר התקיים, ולכן אי אפשר לבטל אותו (וגם המסד חוסם מחיקה כזו).
  const appointment = await findByToken(token);
  if (appointment) {
    const denied = await denyIfNotOwner(req, appointment);
    if (denied) return denied;
  }
  if (appointment && hasStarted(appointment.starts_at)) {
    return NextResponse.json({ error: t('אי אפשר לבטל תור שכבר התקיים.', 'You cannot cancel an appointment that already took place.') }, { status: 409 });
  }
  if (appointment) {
    const { data: review } = await supabase
      .from('reviews')
      .select('id')
      .eq('appointment_id', appointment.id)
      .limit(1);
    if (review && review.length > 0) {
      return NextResponse.json({ error: t('לא ניתן לבטל תור שכבר נכתבה עליו ביקורת.', 'You cannot cancel an appointment that already has a review.') }, { status: 409 });
    }
  }

  const { data, error } = await supabase
    .from('appointments')
    .delete()
    .eq('token', token)
    .select('id');

  if (error) {
    console.error('Cancel appointment error:', error);
    return NextResponse.json({ error: t('שגיאה בביטול התור', 'Could not cancel the appointment') }, { status: 500 });
  }
  if (!data || data.length === 0) {
    return NextResponse.json({ error: t('התור לא נמצא. ייתכן שכבר בוטל.', 'Appointment not found. It may already be cancelled.') }, { status: 404 });
  }
  // הלקוח ביטל: מעדכנים את בעל העסק ואת איש הצוות (ביטול של בעל העסק עובר בנתיב manage)
  if (appointment) {
    after(() =>
      sendBookingEmails({
        type: 'cancelled',
        by: 'customer',
        staffId: appointment.staff_id,
        siteId: appointment.site_id,
        customerName: appointment.customer_name,
        customerPhone: appointment.customer_phone,
        date: appointment.date,
      })
    );
  }
  return NextResponse.json({ success: true });
}
