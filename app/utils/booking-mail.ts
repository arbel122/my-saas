import { getSupabaseAdmin } from './supabase-admin';
import { isRateLimited } from './rate-limit';
import { siteOrigin } from './public-site';
import { CONTACT_EMAIL } from './config';
import { formatApptDate, toWhatsappNumber } from './reminders';
import { israelNow } from './schedule';
import { apptLangOf, apptTextIn, contentInLang, siteLangOf, type SiteLang } from './site-lang';

// מיילים על תורים (דרך Brevo): ללקוח, לבעל העסק ולאיש הצוות. בלי BREVO_API_KEY פשוט לא נשלח כלום.
// שליחה שנכשלה לא מפילה אף פעם את קביעת התור או את הביטול.
//
// מי מקבל מה:
//   תור חדש          -> לקוח (אישור), בעל העסק, איש הצוות
//   הלקוח ביטל       -> בעל העסק, איש הצוות
//   בעל העסק ביטל    -> לקוח, איש הצוות
//   תזכורת (יום לפני) -> לקוח

const DAY = 24 * 60 * 60 * 1000;
// המכסה החינמית של Brevo משותפת עם מיילי ההרשמה ואיפוס הסיסמה, לכן משאירים להם מקום
const MAX_PER_SITE_PER_DAY = 100;
const MAX_TOTAL_PER_DAY = 200;

export const mailEnabled = () => Boolean(process.env.BREVO_API_KEY);

export type BookingEvent = {
  type: 'new' | 'cancelled' | 'reminder';
  by: 'customer' | 'owner';
  siteId: string;
  customerName: string;
  customerPhone?: string | null;
  customerUserId?: string | null;
  staffId?: string | null;
  date: string; // "2026-11-10 בשעה 11:30 (תספורת)"
  token?: string | null; // המזהה האקראי של התור, לקישורי "הוספה ליומן"
  lang?: SiteLang | null; // השפה שבה הלקוח קבע (כפתור עברית/English). ריק = השפה הראשית של האתר
};

export type Audience = 'customer' | 'owner' | 'staff';

export type MailContext = {
  businessName: string;
  businessPhone?: string | null;
  staffName?: string | null;
  siteUrl: string;
  origin: string;
  // שפת אתר העסק. רק המיילים ללקוח עוברים לאנגלית; בעל העסק והצוות מקבלים עברית.
  lang?: SiteLang;
  // מועד התור כפי שהלקוח מכיר אותו: בשפה שלו ועם שם השירות המתורגם
  customerDate?: string;
  // שם העסק בשפה של הלקוח (באתר עם כפתור עברית/English)
  customerBusinessName?: string;
};

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => ESCAPES[c]);
const oneLine = (value: string, max = 120) => value.replace(/\s+/g, ' ').trim().slice(0, max);

export function recipientsFor(event: Pick<BookingEvent, 'type' | 'by'>): Audience[] {
  if (event.type === 'reminder') return ['customer'];
  if (event.type === 'new') return ['customer', 'owner', 'staff'];
  return event.by === 'owner' ? ['customer', 'staff'] : ['owner', 'staff'];
}

export function buildBookingEmail(audience: Audience, event: BookingEvent, ctx: MailContext) {
  const isNew = event.type === 'new';
  const en = audience === 'customer' && ctx.lang === 'en';
  const t = (he: string, enText: string) => (en ? enText : he);
  const dateText = formatApptDate(event.date);
  const when = oneLine(audience === 'customer' && ctx.customerDate ? ctx.customerDate : en ? dateText.replace(' בשעה ', ' at ') : dateText);
  const customer = oneLine(event.customerName || '', 60) || 'לקוח';
  const business = oneLine(audience === 'customer' && ctx.customerBusinessName ? ctx.customerBusinessName : ctx.businessName, 80);

  const rows: Array<[string, string]> = [[t('עסק', 'Business'), business]];
  if (audience !== 'customer') rows.push(['לקוח', customer]);
  rows.push([t('מועד', 'When'), when]);
  if (ctx.staffName) rows.push([t('אצל', 'With'), oneLine(ctx.staffName, 60)]);

  const phone = audience === 'customer' ? ctx.businessPhone : event.customerPhone;
  if (phone) rows.push([audience === 'customer' ? t('טלפון העסק', 'Business phone') : 'טלפון', oneLine(phone, 30)]);
  const whatsapp = phone ? toWhatsappNumber(phone) : '';

  let title: string;
  let subject: string;
  let note = '';
  let link: { label: string; url: string };
  let footer: string;

  if (audience === 'customer' && event.type === 'reminder') {
    title = t('תזכורת: יש לך תור מחר', 'Reminder: you have an appointment tomorrow');
    subject = `${title}: ${business}, ${when}`;
    note = t('אם לא תוכלו להגיע, בטלו עכשיו כדי שהשעה תתפנה ללקוח אחר.', 'If you can’t make it, please cancel now so someone else can take the time.');
    link = { label: t('התורים שלי: פרטים וביטול', 'My appointments: details and cancelling'), url: `${ctx.origin}/my-appointments` };
    footer = t('המייל נשלח כתזכורת לתור שקבעת באתר העסק.', 'This is a reminder for an appointment you booked on the business’s website.');
  } else if (audience === 'customer') {
    title = isNew ? t('התור שלך נקבע', 'Your appointment is booked') : t('התור שלך בוטל', 'Your appointment was cancelled');
    subject = `${title}: ${business}, ${when}`;
    note = isNew
      ? t('אם לא תוכלו להגיע, בטלו מראש כדי שהשעה תתפנה.', 'If you can’t make it, please cancel in advance so the time is freed up.')
      : t('העסק ביטל את התור. אפשר לקבוע מועד חדש באתר העסק.', 'The business cancelled this appointment. You can book a new time on their website.');
    link = isNew
      ? { label: t('התורים שלי: פרטים וביטול', 'My appointments: details and cancelling'), url: `${ctx.origin}/my-appointments` }
      : { label: t('קביעת תור חדש', 'Book a new appointment'), url: ctx.siteUrl };
    footer = t('המייל נשלח כי נקבע תור מהחשבון שלך באתר העסק.', 'You got this e-mail because an appointment was booked from your account on the business’s website.');
  } else {
    title = isNew ? (audience === 'staff' ? 'נקבע אצלך תור חדש' : 'נקבע תור חדש') : audience === 'staff' ? 'תור אצלך בוטל' : 'תור בוטל';
    subject = `${title}: ${customer}, ${when}`;
    note = isNew ? '' : 'השעה התפנתה ואפשר לקבוע אותה מחדש.';
    link = { label: 'לכל התורים', url: `${ctx.origin}/${audience === 'staff' ? 'staff' : 'dashboard'}` };
    footer =
      audience === 'staff'
        ? 'המייל נשלח לחברי הצוות של העסק.'
        : 'אפשר לכבות את ההתראות בעורך האתר, בתפריט ההגדרות.';
  }

  const whatsappLabel = audience === 'customer' ? t('שליחת וואטסאפ לעסק', 'Message the business on WhatsApp') : 'שליחת וואטסאפ ללקוח';
  // ללקוח, על תור שעוד יתקיים: קישורים להוספת התור ליומן בטלפון
  const calendar =
    audience === 'customer' && event.type !== 'cancelled' && event.token
      ? { google: `${ctx.origin}/api/calendar/${event.token}?type=google`, ics: `${ctx.origin}/api/calendar/${event.token}` }
      : null;

  const text = [
    title,
    ...rows.map(([label, value]) => `${label}: ${value}`),
    note,
    `${link.label}: ${link.url}`,
    calendar ? `${t('הוספה ל-Google Calendar', 'Add to Google Calendar')}: ${calendar.google}
${t('הוספה ליומן באייפון או ב-Outlook', 'Add to iPhone or Outlook calendar')}: ${calendar.ics}` : '',
    whatsapp ? `${whatsappLabel}: https://wa.me/${whatsapp}` : '',
    footer,
  ]
    .filter(Boolean)
    .join('\n');

  const dir = en ? 'ltr' : 'rtl';
  const html = `<!doctype html><html lang="${en ? 'en' : 'he'}" dir="${dir}"><body style="margin:0;background:#f4f4f5;font-family:Arial,sans-serif;color:#18181b">
<div dir="${dir}" style="max-width:480px;margin:0 auto;padding:24px 16px;text-align:${en ? 'left' : 'right'}">
<div style="background:#ffffff;border-radius:12px;padding:24px">
<h1 style="margin:0 0 16px;font-size:22px">${escapeHtml(title)}</h1>
<table dir="${dir}" style="border-collapse:collapse;font-size:16px;line-height:1.5">
${rows.map(([label, value]) => `<tr><td style="padding:${en ? '4px 16px 4px 0' : '4px 0 4px 16px'};color:#71717a;white-space:nowrap">${label}</td><td style="padding:4px 0;font-weight:bold">${escapeHtml(value)}</td></tr>`).join('\n')}
</table>
${note ? `<p style="margin:16px 0 0">${note}</p>` : ''}
<p style="margin:24px 0 0"><a href="${escapeHtml(link.url)}" style="display:inline-block;background:#18181b;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">${link.label}</a></p>
${calendar ? `<p style="margin:16px 0 0;font-size:15px">${t('הוספה ליומן', 'Add to calendar')}: <a href="${escapeHtml(calendar.google)}" style="color:#1d4ed8;font-weight:bold">Google</a> | <a href="${escapeHtml(calendar.ics)}" style="color:#1d4ed8;font-weight:bold">${t('אייפון או Outlook', 'iPhone or Outlook')}</a></p>` : ''}
${whatsapp ? `<p style="margin:12px 0 0"><a href="https://wa.me/${whatsapp}" style="color:#15803d;font-weight:bold">${whatsappLabel}</a></p>` : ''}
</div>
<p style="font-size:12px;color:#71717a;margin:12px 4px 0">${footer}</p>
</div></body></html>`;

  return { subject, html, text };
}

async function send(apiKey: string, siteId: string, to: string, mail: ReturnType<typeof buildBookingEmail>) {
  try {
    if (await isRateLimited(`mail:site:${siteId}`, MAX_PER_SITE_PER_DAY, DAY)) return;
    if (await isRateLimited('mail:all', MAX_TOTAL_PER_DAY, DAY)) return;

    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: 'Opnyx', email: process.env.BREVO_SENDER_EMAIL || CONTACT_EMAIL },
        to: [{ email: to }],
        subject: mail.subject,
        htmlContent: mail.html,
        textContent: mail.text,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      // רק קוד השגיאה: בלי פרטי לקוח ובלי המפתח
      const body = await res.json().catch(() => null);
      // ההסבר של Brevo (למשל "Key not found" או "unrecognised IP address") עוזר להבין מה לתקן. בלי פרטי לקוח ובלי המפתח.
      const reason = typeof body?.message === 'string' ? body.message.replace(/xkeysib-[\w-]+/g, '[key]').slice(0, 160) : '';
      console.error('[mail] Brevo rejected a booking e-mail:', res.status, body?.code ?? '', reason);
    }
  } catch (err) {
    console.error('[mail] booking e-mail failed:', err instanceof Error ? err.message : 'unknown error');
  }
}

export async function sendBookingEmails(event: BookingEvent) {
  try {
    const apiKey = process.env.BREVO_API_KEY;
    if (!apiKey) {
      console.warn('[mail] BREVO_API_KEY is not set, booking e-mails skipped');
      return;
    }

    const supabase = getSupabaseAdmin();
    const { data: site } = await supabase.from('sites').select('user_id, name, content').eq('id', event.siteId).maybeSingle();
    if (!site) return;

    let staff: { user_id: string | null; name: string } | null = null;
    if (event.staffId) {
      const { data } = await supabase
        .from('site_staff')
        .select('user_id, name')
        .eq('id', event.staffId)
        .eq('site_id', event.siteId)
        .maybeSingle();
      staff = data;
    }

    const origin = siteOrigin();
    const slug = typeof site.content?.slug === 'string' ? site.content.slug : '';
    const ctx: MailContext = {
      businessName: String(site.content?.businessName || site.name || 'העסק'),
      businessPhone: typeof site.content?.contactPhone === 'string' ? site.content.contactPhone : null,
      staffName: staff?.name ?? null,
      siteUrl: slug ? `${origin}/b/${encodeURIComponent(slug)}` : `${origin}/site/${event.siteId}`,
      origin,
      lang: event.lang ?? siteLangOf(site.content),
    };
    ctx.customerDate = apptTextIn(formatApptDate(event.date), site.content, ctx.lang ?? 'he');
    const shown = contentInLang(site.content ?? {}, ctx.lang ?? 'he');
    if (typeof shown.businessName === 'string' && shown.businessName.trim()) ctx.customerBusinessName = shown.businessName;

    const userIds: Record<Audience, string | null> = {
      customer: event.customerUserId ?? null,
      owner: site.content?.emailNotifications === false ? null : site.user_id,
      // בעל עסק שהוא גם איש צוות לא יקבל את אותה התראה פעמיים
      staff: staff?.user_id && staff.user_id !== site.user_id ? staff.user_id : null,
    };

    // לפי הסדר: קודם הלקוח, כדי שאם המכסה היומית כמעט נגמרה הוא יקבל ראשון
    for (const audience of recipientsFor(event)) {
      const userId = userIds[audience];
      if (!userId) continue;
      const { data } = await supabase.auth.admin.getUserById(userId);
      const to = data?.user?.email;
      if (!to) continue;
      await send(apiKey, event.siteId, to, buildBookingEmail(audience, event, ctx));
    }
  } catch (err) {
    console.error('[mail] booking e-mails failed:', err instanceof Error ? err.message : 'unknown error');
  }
}

// תזכורת במייל ללקוחות שיש להם תור מחר (שעון ישראל). נקרא מהמשימה היומית.
// כל תור מקבל תזכורת אחת בלבד (reminder_sent_at). תורים ישנים בלי חשבון לקוח מדולגים.
export async function sendTomorrowReminders(limit = 100): Promise<number> {
  if (!mailEnabled()) return 0;
  const supabase = getSupabaseAdmin();
  const { date: today } = israelNow();
  const tomorrow = new Date(`${today}T00:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const day = tomorrow.toISOString().slice(0, 10);

  const { data: rows, error } = await supabase
    .from('appointments')
    // * ולא רשימת עמודות: כך זה עובד גם לפני שנוספה עמודת language
    .select('*')
    .gte('starts_at', `${day}T00:00:00`)
    .lt('starts_at', `${day}T23:59:59`)
    .is('reminder_sent_at', null)
    .not('customer_user_id', 'is', null)
    .order('starts_at', { ascending: true })
    .limit(limit);
  if (error) {
    console.error('[mail] reminders query failed:', error.message);
    return 0;
  }

  let sent = 0;
  for (const r of rows ?? []) {
    // מסמנים לפני השליחה, כדי שהרצה כפולה לא תשלח פעמיים
    const { data: claimed } = await supabase
      .from('appointments')
      .update({ reminder_sent_at: new Date().toISOString() })
      .eq('id', r.id)
      .is('reminder_sent_at', null)
      .select('id');
    if (!claimed?.length) continue;
    await sendBookingEmails({
      type: 'reminder',
      by: 'owner',
      siteId: r.site_id,
      customerName: r.customer_name,
      customerPhone: r.customer_phone,
      customerUserId: r.customer_user_id,
      staffId: r.staff_id,
      date: r.date,
      token: r.token,
      lang: apptLangOf(r),
    });
    sent++;
  }
  return sent;
}
