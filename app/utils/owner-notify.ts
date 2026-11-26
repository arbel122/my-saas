import { getSupabaseAdmin } from './supabase-admin';
import { isRateLimited } from './rate-limit';
import { siteOrigin } from './public-site';
import { CONTACT_EMAIL } from './config';
import { formatApptDate, toWhatsappNumber } from './reminders';

// מייל לבעל העסק כשנקבע או בוטל תור, דרך Brevo. בלי BREVO_API_KEY פשוט לא נשלח כלום.
// שליחה שנכשלה לא מפילה אף פעם את קביעת התור או את הביטול.

const DAY = 24 * 60 * 60 * 1000;
// המכסה החינמית של Brevo משותפת עם מיילי ההרשמה ואיפוס הסיסמה, לכן משאירים להם מקום
const MAX_PER_SITE_PER_DAY = 40;
const MAX_TOTAL_PER_DAY = 200;

export type BookingNotice = {
  type: 'new' | 'cancelled';
  siteId: string;
  customerName: string;
  customerPhone?: string | null;
  date: string; // "2026-11-10 בשעה 11:30 (תספורת)"
  staffName?: string | null;
};

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => ESCAPES[c]);
const oneLine = (value: string) => value.replace(/\s+/g, ' ').trim();

export function buildOwnerEmail(notice: BookingNotice, businessName: string, dashboardUrl: string) {
  const isNew = notice.type === 'new';
  const when = oneLine(formatApptDate(notice.date));
  const name = oneLine(notice.customerName || '') || 'לקוח';
  const title = isNew ? 'נקבע תור חדש' : 'תור בוטל';
  const subject = `${title}: ${name}, ${when}`;

  const rows: Array<[string, string]> = [
    ['עסק', oneLine(businessName)],
    ['לקוח', name],
    ['מועד', when],
  ];
  if (notice.staffName) rows.push(['אצל', oneLine(notice.staffName)]);
  if (notice.customerPhone) rows.push(['טלפון', oneLine(notice.customerPhone)]);

  const whatsapp = notice.customerPhone ? toWhatsappNumber(notice.customerPhone) : '';
  const note = isNew ? '' : 'השעה התפנתה ואפשר לקבוע אותה מחדש.';
  const footer = 'אפשר לכבות את ההתראות בעורך האתר, בתפריט ההגדרות.';

  const text = [
    title,
    ...rows.map(([label, value]) => `${label}: ${value}`),
    note,
    whatsapp ? `וואטסאפ ללקוח: https://wa.me/${whatsapp}` : '',
    `לכל התורים: ${dashboardUrl}`,
    footer,
  ]
    .filter(Boolean)
    .join('\n');

  const html = `<!doctype html><html lang="he" dir="rtl"><body style="margin:0;background:#f4f4f5;font-family:Arial,sans-serif;color:#18181b">
<div dir="rtl" style="max-width:480px;margin:0 auto;padding:24px 16px;text-align:right">
<div style="background:#ffffff;border-radius:12px;padding:24px">
<h1 style="margin:0 0 16px;font-size:22px">${escapeHtml(title)}</h1>
<table dir="rtl" style="border-collapse:collapse;font-size:16px;line-height:1.5">
${rows.map(([label, value]) => `<tr><td style="padding:4px 0 4px 16px;color:#71717a;white-space:nowrap">${label}</td><td style="padding:4px 0;font-weight:bold">${escapeHtml(value)}</td></tr>`).join('\n')}
</table>
${note ? `<p style="margin:16px 0 0">${note}</p>` : ''}
<p style="margin:24px 0 0"><a href="${escapeHtml(dashboardUrl)}" style="display:inline-block;background:#18181b;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">לכל התורים</a></p>
${whatsapp ? `<p style="margin:12px 0 0"><a href="https://wa.me/${whatsapp}" style="color:#15803d;font-weight:bold">שליחת וואטסאפ ללקוח</a></p>` : ''}
</div>
<p style="font-size:12px;color:#71717a;margin:12px 4px 0">${footer}</p>
</div></body></html>`;

  return { subject, html, text };
}

export async function notifyOwner(notice: BookingNotice) {
  try {
    const apiKey = process.env.BREVO_API_KEY;
    if (!apiKey) {
      console.warn('[mail] BREVO_API_KEY is not set, owner notification skipped');
      return;
    }

    const supabase = getSupabaseAdmin();
    const { data: site } = await supabase.from('sites').select('user_id, name, content').eq('id', notice.siteId).maybeSingle();
    if (!site || site.content?.emailNotifications === false) return;

    const { data: owner } = await supabase.auth.admin.getUserById(site.user_id);
    const to = owner?.user?.email;
    if (!to) return;

    if (await isRateLimited(`mail:site:${notice.siteId}`, MAX_PER_SITE_PER_DAY, DAY)) return;
    if (await isRateLimited('mail:all', MAX_TOTAL_PER_DAY, DAY)) return;

    const businessName = site.content?.businessName || site.name || 'העסק שלך';
    const { subject, html, text } = buildOwnerEmail(notice, String(businessName), `${siteOrigin()}/dashboard`);

    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: 'Opnyx', email: process.env.BREVO_SENDER_EMAIL || CONTACT_EMAIL },
        to: [{ email: to }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      // רק קוד השגיאה: בלי פרטי לקוח ובלי המפתח
      const body = await res.json().catch(() => null);
      console.error('[mail] Brevo rejected the owner notification:', res.status, body?.code ?? '');
    }
  } catch (err) {
    console.error('[mail] owner notification failed:', err instanceof Error ? err.message : 'unknown error');
  }
}
