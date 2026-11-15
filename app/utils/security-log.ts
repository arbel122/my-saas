import { getSupabaseAdmin } from './supabase-admin';

// רישום אירועי אבטחה (חסימת הגבלת קצב, חתימה לא תקינה, סוד שגוי) לטבלה security_events ב-Supabase.
// אפשר לראות אותם ב-Supabase: Table Editor -> security_events. לא שומרים כאן סיסמאות, טוקנים או תוכן בקשות.
export type SecurityEvent = {
  type: string;
  ip?: string | null;
  userId?: string | null;
  detail?: string | null;
};

export async function logSecurityEvent(event: SecurityEvent) {
  const row = {
    type: event.type.slice(0, 60),
    ip: event.ip ? event.ip.slice(0, 64) : null,
    user_id: event.userId ?? null,
    detail: event.detail ? event.detail.slice(0, 300) : null,
  };
  console.warn('[security]', row.type, row.ip ?? '', row.detail ?? '');
  try {
    await getSupabaseAdmin().from('security_events').insert(row);
  } catch {
    // הרישום לא אמור להפיל את הבקשה
  }
}
