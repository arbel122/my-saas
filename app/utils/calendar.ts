// הוספת תור ליומן: קישור ל-Google Calendar וקובץ ics (אייפון, Outlook ושאר היומנים).
// שעות התורים נשמרות בשעון ישראל בלי אזור זמן ("2026-12-07T10:00:00"), ולכן ממירים אותן ל-UTC.

export type CalendarEvent = {
  uid: string;
  title: string;
  start: string; // שעון ישראל, "YYYY-MM-DDTHH:MM:SS"
  end: string;
  location?: string;
  details?: string;
};

const ZONE = 'Asia/Jerusalem';

// כמה דקות ישראל מקדימה את UTC ברגע נתון (120 בחורף, 180 בקיץ)
function israelOffsetMinutes(at: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: ZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return Math.round((asUtc - at.getTime()) / 60000);
}

export function israelLocalToUtc(local: string): Date {
  const naive = new Date(`${local.slice(0, 19)}Z`);
  // פעמיים, כדי לדייק גם סביב המעבר לשעון קיץ
  let utc = new Date(naive.getTime() - israelOffsetMinutes(naive) * 60000);
  utc = new Date(naive.getTime() - israelOffsetMinutes(utc) * 60000);
  return utc;
}

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export function googleCalendarUrl(e: CalendarEvent): string {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: e.title,
    dates: `${stamp(israelLocalToUtc(e.start))}/${stamp(israelLocalToUtc(e.end))}`,
    ctz: ZONE,
  });
  if (e.details) params.set('details', e.details);
  if (e.location) params.set('location', e.location);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

// טקסט בתוך קובץ ics: פסיקים, נקודה-פסיק, לוכסן הפוך ושורות חדשות מקבלים escape
const icsText = (value: string) => value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// שורות ארוכות מ-75 בתים מקופלות לפי התקן
function fold(line: string): string {
  const bytes = Buffer.from(line, 'utf8');
  if (bytes.length <= 75) return line;
  const out: string[] = [];
  let current = '';
  for (const ch of line) {
    if (Buffer.byteLength(current + ch, 'utf8') > (out.length ? 74 : 75)) {
      out.push(current);
      current = ch;
    } else {
      current += ch;
    }
  }
  out.push(current);
  return out.join('\r\n ');
}

export function icsFile(e: CalendarEvent): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Opnyx//Booking//HE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${e.uid}@opnyx`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(israelLocalToUtc(e.start))}`,
    `DTEND:${stamp(israelLocalToUtc(e.end))}`,
    `SUMMARY:${icsText(e.title)}`,
    ...(e.location ? [`LOCATION:${icsText(e.location)}`] : []),
    ...(e.details ? [`DESCRIPTION:${icsText(e.details)}`] : []),
    // התראה בטלפון שעה לפני התור
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsText(e.title)}`,
    'TRIGGER:-PT1H',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}

// "2026-12-07 בשעה 10:00 (תספורת)" -> "תספורת"
export function serviceFromDate(date: string): string {
  return /\(([^)]+)\)\s*$/.exec(date || '')?.[1]?.trim() || 'תור';
}
