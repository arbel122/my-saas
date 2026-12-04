import { NextResponse, after } from 'next/server';
import { mailEnabled, sendBookingEmails } from '@/app/utils/booking-mail';
import { apptLangOf } from '@/app/utils/site-lang';
import { getSupabaseAdmin } from '@/app/utils/supabase-admin';
import { getUserFromRequest } from '@/app/utils/auth';
import { hasStarted } from '@/app/utils/schedule';
import { uiT } from '@/app/utils/ui-lang';

// ביטול תור על ידי בעל העסק. השעה מתפנה ללקוחות אחרים.
export async function DELETE(req: Request) {
  const t = await uiT();
  const user = await getUserFromRequest(req);
  if (!user) return NextResponse.json({ error: t('יש להתחבר', 'Please log in') }, { status: 401 });

  const body = await req.json().catch(() => null);
  const id = body?.id;
  if (typeof id !== 'string' && typeof id !== 'number') {
    return NextResponse.json({ error: t('תור לא תקין', 'Invalid appointment') }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  const { data: appt } = await supabase.from('appointments').select('*').eq('id', id).maybeSingle();
  if (!appt) return NextResponse.json({ error: t('התור לא נמצא', 'Appointment not found') }, { status: 404 });

  // רק בעל האתר רשאי לבטל תור שלו
  const { data: site } = await supabase.from('sites').select('id').eq('id', appt.site_id).eq('user_id', user.id).maybeSingle();
  if (!site) return NextResponse.json({ error: t('אין הרשאה', 'Not allowed') }, { status: 403 });

  if (hasStarted(appt.starts_at)) {
    return NextResponse.json({ error: t('אי אפשר לבטל תור שכבר התקיים.', 'You cannot cancel an appointment that already took place.') }, { status: 409 });
  }

  const { error } = await supabase.from('appointments').delete().eq('id', appt.id);
  if (error) {
    console.error('Owner cancel error:', error);
    return NextResponse.json({ error: t('שגיאה בביטול התור', 'Could not cancel the appointment') }, { status: 500 });
  }
  // בעל העסק ביטל: הלקוח חייב לדעת, וגם איש הצוות
  after(() =>
    sendBookingEmails({
      type: 'cancelled',
      by: 'owner',
      siteId: appt.site_id,
      customerName: appt.customer_name,
      customerPhone: appt.customer_phone,
      customerUserId: appt.customer_user_id,
      staffId: appt.staff_id,
      date: appt.date,
      lang: apptLangOf(appt),
    })
  );
  return NextResponse.json({ ok: true, customerEmailed: mailEnabled() && !!appt.customer_user_id });
}
