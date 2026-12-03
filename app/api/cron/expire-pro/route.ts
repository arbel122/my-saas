import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { getSupabaseAdmin } from '@/app/utils/supabase-admin';
import { setProStatus } from '@/app/utils/pro';
import { getClientIp } from '@/app/utils/rate-limit';
import { logSecurityEvent } from '@/app/utils/security-log';
import { sendTomorrowReminders } from '@/app/utils/booking-mail';

// שליחת התזכורות יכולה לקחת זמן
export const maxDuration = 60;

// השוואה בזמן קבוע, כדי שאי אפשר יהיה לנחש את הסוד לפי זמן התגובה
function sameSecret(given: string, expected: string) {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

// משימה יומית (Vercel Cron, 03:00 UTC = בוקר בישראל): מורידה מהאוויר אתרים של מנויים שהתקופה ששולמה להם נגמרה,
// מנקה רשומות ישנות של הגבלת קצב ושל יומן האבטחה, ושולחת ללקוחות תזכורת על התורים של מחר.
// Vercel שולח את CRON_SECRET בכותרת Authorization, ובלעדיו הנתיב סגור.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !sameSecret(req.headers.get('authorization') ?? '', `Bearer ${secret}`)) {
    await logSecurityEvent({ type: 'cron_bad_secret', ip: getClientIp(req) });
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const admin = getSupabaseAdmin();
  const dayAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
  const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
  await admin.from('rate_limits').delete().lt('window_start', dayAgo);
  await admin.from('security_events').delete().lt('created_at', ninetyDaysAgo);

  const { data, error } = await admin
    .from('pro_users')
    .select('user_id, paypal_subscription_id')
    .eq('is_active', true)
    .lt('ends_at', new Date().toISOString());

  if (error) {
    console.error('Expire pro error:', error);
    return NextResponse.json({ error: 'Query failed' }, { status: 500 });
  }

  for (const row of data ?? []) {
    await setProStatus(row.user_id, row.paypal_subscription_id, false);
  }

  // תזכורות: תקלה כאן לא מפילה את שאר המשימה
  let reminders = 0;
  try {
    reminders = await sendTomorrowReminders();
  } catch (err) {
    console.error('[mail] reminders failed:', err instanceof Error ? err.message : 'unknown error');
  }
  return NextResponse.json({ expired: data?.length ?? 0, reminders });
}
