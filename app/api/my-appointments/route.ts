import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/app/utils/supabase-admin';
import { UUID_RE, getUserFromRequest } from '@/app/utils/auth';
import { hasStarted } from '@/app/utils/schedule';
import { uiT } from '@/app/utils/ui-lang';

// כל התורים של הלקוח המחובר (אפשר לסנן לפי אתר). מגיעים מהחשבון, לא מהמכשיר.
export async function GET(req: Request) {
  const t = await uiT();
  const user = await getUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: t('יש להתחבר כדי לראות את התורים שלך.', 'Please log in to see your appointments.'), needsLogin: true }, { status: 401 });
  }

  const siteId = new URL(req.url).searchParams.get('siteId');
  if (siteId && !UUID_RE.test(siteId)) {
    return NextResponse.json({ appointments: [] });
  }

  // תורים שעברו לפני יותר מ־60 יום לא מוצגים (הם נשארים במערכת וביומן של העסק)
  const cutoff = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const supabase = getSupabaseAdmin();
  let query = supabase
    .from('appointments')
    .select('*')
    .eq('customer_user_id', user.id)
    .gte('starts_at', `${cutoff}T00:00:00`)
    .order('starts_at', { ascending: false })
    .limit(100);
  if (siteId) query = query.eq('site_id', siteId);

  const { data: rows, error } = await query;
  if (error) {
    console.error('My appointments error:', error);
    return NextResponse.json({ error: t('שגיאה בטעינת התורים', 'Could not load the appointments') }, { status: 500 });
  }
  if (!rows || rows.length === 0) {
    return NextResponse.json({ appointments: [] });
  }

  const siteIds = [...new Set(rows.map((r) => r.site_id))];
  const [{ data: sites }, { data: reviews }] = await Promise.all([
    supabase.from('sites').select('id, name, content').in('id', siteIds),
    supabase.from('reviews').select('appointment_id').in('appointment_id', rows.map((r) => r.id)),
  ]);

  // שמות המטפלים (אם יש צוות)
  const staffIds = [...new Set(rows.map((r) => r.staff_id).filter(Boolean))];
  const staffNames = new Map<string, string>();
  if (staffIds.length > 0) {
    const { data: staffRows } = await supabase.from('site_staff').select('id, name').in('id', staffIds);
    for (const st of staffRows ?? []) staffNames.set(st.id, st.name);
  }

  const businessNames = new Map<string, string>();
  const businessPhones = new Map<string, string>();
  for (const s of sites ?? []) {
    businessNames.set(s.id, s.content?.businessName || s.name || 'עסק');
    // מספר הוואטסאפ של העסק כבר מוצג בציבור באתר, והלקוח צריך אותו כדי להודיע על ביטול
    if (typeof s.content?.contactPhone === 'string' && s.content.contactPhone.trim()) businessPhones.set(s.id, s.content.contactPhone.trim().slice(0, 30));
  }
  const reviewed = new Set((reviews ?? []).map((r) => r.appointment_id));

  return NextResponse.json({
    appointments: rows.map((r) => {
      const started = hasStarted(r.starts_at);
      return {
        token: r.token,
        siteId: r.site_id,
        businessName: businessNames.get(r.site_id) ?? 'עסק',
        contactPhone: businessPhones.get(r.site_id) ?? null,
        staffName: r.staff_id ? staffNames.get(r.staff_id) ?? null : null,
        date: r.date,
        reviewed: reviewed.has(r.id),
        canCancel: !started,
        canReview: started,
      };
    }),
  });
}
