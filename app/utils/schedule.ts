// לוגיקת שעות פעילות וחלונות תור. קוד טהור, משותף לשרת ולדפדפן.

export type DayHours = { open: string; close: string };
// open/close: שעות ברירת המחדל. perDay: שעות אחרות ליום מסוים בשבוע (למשל שישי עד 13:00), לפי מספר היום (0 = ראשון).
export type Schedule = { days: number[]; open: string; close: string; perDay?: Record<string, DayHours> };
// date בלבד = כל היום. date + until = תקופה (חופשה). date + from + to = חלק מהיום.
export type Closure = { date: string; until?: string; from?: string; to?: string };
// שעות פעילות אחרות בתאריך מסוים. אפשר גם לפתוח ביום שבדרך כלל סגור.
export type DayOverride = { date: string; open: string; close: string };

export const MAX_CLOSURES = 100;

export const DEFAULT_SCHEDULE: Schedule = { days: [0, 1, 2, 3, 4], open: '09:00', close: '19:00' };
// הקפיצה הקטנה ביותר בין שעות התחלה (לשירות קצר מאוד)
export const MIN_SLOT_STEP = 15;

const DAY_NAMES = ["א'", "ב'", "ג'", "ד'", "ה'", "ו'", "ש'"];
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function toTime(minutes: number): string {
  const m = Math.max(0, Math.min(minutes, 24 * 60 - 1));
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

// "60 דקות" / "45" / "שעה" / "שעה וחצי" / "1.5 שעות" -> דקות. ברירת מחדל: 60.
export function parseDurationMinutes(text?: string): number {
  if (!text) return 60;
  const t = String(text).replace(',', '.');
  const num = parseFloat(t.match(/\d+(\.\d+)?/)?.[0] ?? '');
  let minutes = 60;

  if (/שעתיים/.test(t)) minutes = 120;
  else if (/שעה|שעות|hour/i.test(t)) {
    if (!Number.isNaN(num)) minutes = Math.round(num * 60);
    else minutes = /וחצי/.test(t) ? 90 : 60;
  } else if (!Number.isNaN(num)) minutes = Math.round(num);

  const rounded = Math.ceil(minutes / 15) * 15;
  return Math.max(15, Math.min(rounded, 480));
}

export function getSchedule(content: unknown): Schedule {
  const raw = (content as { schedule?: Partial<Schedule> } | null)?.schedule;
  if (!raw) return DEFAULT_SCHEDULE;

  const days = Array.isArray(raw.days)
    ? Array.from(new Set(raw.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))).sort()
    : [];
  const open = typeof raw.open === 'string' && TIME_RE.test(raw.open) ? raw.open : DEFAULT_SCHEDULE.open;
  const close = typeof raw.close === 'string' && TIME_RE.test(raw.close) ? raw.close : DEFAULT_SCHEDULE.close;

  if (days.length === 0 || toMinutes(open) >= toMinutes(close)) return DEFAULT_SCHEDULE;

  // שעות לפי יום בשבוע: רק לימים פעילים, ורק אם השעות תקינות ושונות מברירת המחדל
  const perDay: Record<string, DayHours> = {};
  const rawPer = (raw as { perDay?: unknown }).perDay;
  if (rawPer && typeof rawPer === 'object') {
    for (const d of days) {
      const h = (rawPer as Record<string, Partial<DayHours> | undefined>)[String(d)];
      if (h && typeof h.open === 'string' && typeof h.close === 'string' && TIME_RE.test(h.open) && TIME_RE.test(h.close) && toMinutes(h.open) < toMinutes(h.close) && (h.open !== open || h.close !== close)) {
        perDay[String(d)] = { open: h.open, close: h.close };
      }
    }
  }
  return Object.keys(perDay).length ? { days, open, close, perDay } : { days, open, close };
}

// השעות של יום בשבוע (0 = ראשון), או null אם העסק לא פעיל בו
export function hoursForDay(schedule: Schedule, day: number): DayHours | null {
  if (!schedule.days.includes(day)) return null;
  return schedule.perDay?.[String(day)] ?? { open: schedule.open, close: schedule.close };
}

export function getClosures(content: unknown): Closure[] {
  const raw = (content as { closures?: unknown } | null)?.closures;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (c): c is Closure =>
        !!c &&
        typeof c.date === 'string' &&
        DATE_RE.test(c.date) &&
        (c.until === undefined || c.until === '' || (typeof c.until === 'string' && DATE_RE.test(c.until) && c.until >= c.date)) &&
        (c.from === undefined || c.from === '' || TIME_RE.test(c.from)) &&
        (c.to === undefined || c.to === '' || TIME_RE.test(c.to))
    )
    .map((c) => ({ date: c.date, ...(c.until && c.until !== c.date ? { until: c.until } : {}), ...(c.from && c.to && !c.until ? { from: c.from, to: c.to } : {}) }))
    .slice(0, MAX_CLOSURES);
}

export function getOverrides(content: unknown): DayOverride[] {
  const raw = (content as { overrides?: unknown } | null)?.overrides;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (o): o is DayOverride =>
        !!o && typeof o.date === 'string' && DATE_RE.test(o.date) && typeof o.open === 'string' && TIME_RE.test(o.open) && typeof o.close === 'string' && TIME_RE.test(o.close) && toMinutes(o.open) < toMinutes(o.close)
    )
    .map((o) => ({ date: o.date, open: o.open, close: o.close }))
    .slice(0, MAX_CLOSURES);
}

// האם התאריך נסגר כל היום (סגירה ליום אחד או לתקופה)
export function isClosedAllDay(content: unknown, date: string): boolean {
  return getClosures(content).some((c) => {
    if (c.from && c.to) return false;
    return date >= c.date && date <= (c.until ?? c.date);
  });
}

export function isBookingEnabled(content: unknown): boolean {
  return (content as { bookingEnabled?: boolean } | null)?.bookingEnabled !== false;
}

// 0 = ראשון ... 6 = שבת
export function dayOfWeek(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

// "ימים א'-ה': 09:00 - 19:00". ימים עם שעות שונות מופיעים בנפרד: "ימים א'-ה': 09:00 - 19:00, ימים ו': 09:00 - 13:00"
// באנגלית: "Sun-Thu: 09:00 - 19:00, Fri: 09:00 - 13:00"
const DAY_NAMES_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function formatSchedule(schedule: Schedule, lang: 'he' | 'en' = 'he'): string {
  const names = lang === 'en' ? DAY_NAMES_EN : DAY_NAMES;
  const groups = new Map<string, number[]>();
  for (const d of schedule.days) {
    const h = hoursForDay(schedule, d) as DayHours;
    const key = `${h.open} - ${h.close}`;
    groups.set(key, [...(groups.get(key) ?? []), d]);
  }
  const describe = (days: number[]) => {
    const runs: string[] = [];
    let i = 0;
    while (i < days.length) {
      let j = i;
      while (j + 1 < days.length && days[j + 1] === days[j] + 1) j++;
      runs.push(j - i >= 2 ? `${names[days[i]]}-${names[days[j]]}` : days.slice(i, j + 1).map((d) => names[d]).join(', '));
      i = j + 1;
    }
    return runs.join(', ');
  };
  // הקבוצה הגדולה ראשונה
  const ordered = [...groups.entries()].sort((a, b) => b[1].length - a[1].length || a[1][0] - b[1][0]);
  return ordered.map(([hours, days]) => (lang === 'en' ? `${describe(days)}: ${hours}` : `ימים ${describe(days)}: ${hours}`)).join(lang === 'en' ? '; ' : ', ');
}

// התאריך והשעה עכשיו בישראל, בלי תלות באזור הזמן של השרת.
export function israelNow(): { date: string; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jerusalem',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, minutes: Number(get('hour')) * 60 + Number(get('minute')) };
}

// האם התור כבר התחיל (שעון ישראל). תורים ישנים בלי שעת התחלה נחשבים כמי שהתקיימו.
export function hasStarted(startsAt?: string | null): boolean {
  if (!startsAt) return true;
  const now = israelNow();
  return startsAt.slice(0, 19) <= `${now.date}T${toTime(now.minutes)}:00`;
}

// כל שעות ההתחלה האפשריות ביום נתון, לפני בדיקת תורים תפוסים.
// השעות קופצות לפי אורך השירות (שירות של 45 דקות: 09:00, 09:45, 10:30...),
// ובנוסף אפשר להתחיל מיד כשתור אחר או סגירה נגמרים (extraStarts, בדקות), כדי שלא יישארו חורים ביומן.
export function generateSlots(content: unknown, date: string, durationMin: number, extraStarts: number[] = []): string[] {
  if (!DATE_RE.test(date)) return [];
  const schedule = getSchedule(content);
  // סגירה לכל היום (או לתקופה) קודמת לכל דבר אחר
  if (isClosedAllDay(content, date)) return [];
  // שעות אחרות בתאריך הזה: מחליפות את שעות היום הקבועות, ומאפשרות גם לפתוח ביום שבדרך כלל סגור
  const override = getOverrides(content).find((o) => o.date === date);
  const hours = override ?? hoursForDay(schedule, dayOfWeek(date));
  if (!hours) return [];

  const closedRanges: Array<[number, number]> = [];
  for (const closure of getClosures(content)) {
    if (closure.date !== date || !closure.from || !closure.to) continue;
    closedRanges.push([toMinutes(closure.from), toMinutes(closure.to)]);
  }

  const openMin = toMinutes(hours.open);
  const closeMin = toMinutes(hours.close);
  const step = Math.max(MIN_SLOT_STEP, durationMin);
  const starts = new Set<number>();
  for (let start = openMin; start + durationMin <= closeMin; start += step) starts.add(start);
  for (const start of [...extraStarts, ...closedRanges.map(([, to]) => to)]) {
    if (Number.isFinite(start) && start >= openMin && start + durationMin <= closeMin) starts.add(start);
  }
  return [...starts]
    .sort((a, b) => a - b)
    .filter((start) => !closedRanges.some(([from, to]) => start < to && start + durationMin > from))
    .map(toTime);
}

// מסנן שעות שכבר עברו (אם התאריך הוא היום) ושעות שחופפות לתורים קיימים.
export function freeSlots(
  content: unknown,
  date: string,
  durationMin: number,
  booked: Array<{ start: number; end: number }>
): string[] {
  const now = israelNow();
  if (date < now.date) return [];

  return generateSlots(content, date, durationMin, booked.map((b) => b.end)).filter((time) => {
    const start = toMinutes(time);
    const end = start + durationMin;
    if (date === now.date && start <= now.minutes) return false;
    return !booked.some((b) => start < b.end && end > b.start);
  });
}
