import { getSupabaseAdmin } from './supabase-admin';
import { logSecurityEvent } from './security-log';

// הגבלת קצב משותפת לכל מופעי השרת: נספרת במסד הנתונים (פונקציה rate_limit_hit ב-Supabase),
// כך שאי אפשר לעקוף אותה בכך שהבקשות מגיעות לשרתים שונים.
// אם המסד לא זמין, נופלים לספירה בזיכרון של המופע הנוכחי, כדי שהאתר ימשיך לעבוד.
const buckets = new Map<string, number[]>();

function memoryCount(key: string, windowMs: number) {
  const now = Date.now();
  const recent = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  recent.push(now);
  buckets.set(key, recent);
  if (buckets.size > 5000) {
    for (const [k, times] of buckets) {
      if (times.every((t) => now - t >= windowMs)) buckets.delete(k);
    }
  }
  return recent.length;
}

export async function isRateLimited(key: string, limit: number, windowMs: number): Promise<boolean> {
  let count: number;
  try {
    const { data, error } = await getSupabaseAdmin().rpc('rate_limit_hit', {
      p_key: key.slice(0, 200),
      p_limit: limit,
      p_window_seconds: Math.max(1, Math.round(windowMs / 1000)),
    });
    if (error || typeof data !== 'number') throw error ?? new Error('bad rate limit reply');
    count = data;
  } catch {
    count = memoryCount(key, windowMs);
  }

  // רושמים רק את החסימה הראשונה בכל חלון, כדי לא להציף את הלוג.
  // ספירת צפיות ולחיצות לא נרשמת: רענון רגיל של דף מגיע לשם, וזה לא חשוד.
  if (count === limit + 1 && !/^(view|event):/.test(key)) {
    await logSecurityEvent({ type: 'rate_limited', detail: key.replace(/:[^:]*@[^:]*/, ':<email>') });
  }
  return count > limit;
}

// כתובת ה-IP של הלקוח. ב-Vercel הכותרת x-real-ip נקבעת על ידי השרת ולא על ידי הדפדפן.
export function getClientIp(req: Request) {
  return (
    req.headers.get('x-real-ip')?.trim() ||
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    'unknown'
  );
}
