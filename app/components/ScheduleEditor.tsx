'use client';

import { useState } from 'react';
import { Closure, DayOverride, Schedule, hoursForDay, israelNow, toMinutes } from '@/app/utils/schedule';
import { useUiT } from './SiteLangContext';

const DAY_LABELS_HE = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const DAY_LABELS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

type Props = {
  schedule: Schedule;
  closures: Closure[];
  overrides: DayOverride[];
  onSave: (schedule: Schedule, closures: Closure[], overrides: DayOverride[]) => void;
  onClose: () => void;
};

type Row = { active: boolean; open: string; close: string };

const showDate = (date: string) => date.split('-').reverse().join('/');
// min-w-0: בלי זה שדה השעה לא מתכווץ, ובטלפון שעת הסגירה נחתכת בקצה המסך
const timeInput = 'w-full min-w-0 bg-white border border-blue-200 rounded-xl px-2 sm:px-3 py-2.5 text-center max-sm:[&::-webkit-calendar-picker-indicator]:hidden outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-40 disabled:bg-gray-50';

export default function ScheduleEditor({ schedule, closures, overrides, onSave, onClose }: Props) {
  const t = useUiT();
  const DAY_LABELS = t.lang === 'en' ? DAY_LABELS_EN : DAY_LABELS_HE;
  // לכל יום בשבוע יש מתג משלו ושעות משלו
  const [rows, setRows] = useState<Row[]>(() =>
    DAY_LABELS.map((_, d) => {
      const hours = hoursForDay(schedule, d);
      return { active: !!hours, open: hours?.open ?? schedule.open, close: hours?.close ?? schedule.close };
    })
  );
  const [list, setList] = useState<Closure[]>(closures);
  const [changes, setChanges] = useState<DayOverride[]>(overrides);
  const today = israelNow().date;

  const [cDate, setCDate] = useState('');
  const [cUntil, setCUntil] = useState('');
  const [cFrom, setCFrom] = useState('');
  const [cTo, setCTo] = useState('');
  const [oDate, setODate] = useState('');
  const [oOpen, setOOpen] = useState('');
  const [oClose, setOClose] = useState('');
  const [error, setError] = useState('');

  const setRow = (d: number, patch: Partial<Row>) => setRows((prev) => prev.map((r, i) => (i === d ? { ...r, ...patch } : r)));

  // מעתיק את השעות של היום הפעיל הראשון לכל הימים
  const copyToAll = () => {
    const first = rows.find((r) => r.active);
    if (!first) return setError(t('צריך לפחות יום פעילות אחד כדי להעתיק ממנו.', 'You need at least one open day to copy from.'));
    setError('');
    setRows((prev) => prev.map((r) => ({ ...r, open: first.open, close: first.close })));
  };

  const addClosure = () => {
    setError('');
    if (!cDate) return setError(t('נא לבחור את תאריך הסגירה (או את תחילת החופשה).', 'Please choose the closing date (or the start of the vacation).'));
    if (cUntil && cUntil < cDate) return setError(t('תאריך הסיום חייב להיות אחרי תאריך ההתחלה.', 'The end date must be after the start date.'));
    const partial = !!(cFrom || cTo);
    if (partial && cUntil && cUntil !== cDate) return setError(t('אפשר לסגור חלק מהיום רק ביום אחד. לתקופה בוחרים סגירה לכל היום.', 'You can close part of a day only for a single day. For a period, choose full-day closure.'));
    if ((cFrom && !cTo) || (!cFrom && cTo)) return setError(t('כדי לסגור טווח שעות צריך למלא גם "משעה" וגם "עד שעה".', 'To close a range of hours, fill in both "From" and "Until".'));
    if (cFrom && cTo && toMinutes(cFrom) >= toMinutes(cTo)) return setError(t('שעת הסיום חייבת להיות אחרי שעת ההתחלה.', 'The end time must be after the start time.'));
    const entry: Closure = { date: cDate, ...(cUntil && cUntil !== cDate ? { until: cUntil } : {}), ...(cFrom && cTo ? { from: cFrom, to: cTo } : {}) };
    setList((prev) => [...prev, entry].sort((a, b) => a.date.localeCompare(b.date)));
    setCDate('');
    setCUntil('');
    setCFrom('');
    setCTo('');
  };

  const addOverride = () => {
    setError('');
    if (!oDate) return setError(t('נא לבחור באיזה תאריך השעות שונות.', 'Please choose the date with different hours.'));
    if (!oOpen || !oClose) return setError(t('נא למלא שעת פתיחה ושעת סגירה לתאריך הזה.', 'Please fill in opening and closing times for this date.'));
    if (toMinutes(oOpen) >= toMinutes(oClose)) return setError(t('שעת הפתיחה חייבת להיות לפני שעת הסגירה.', 'The opening time must be before the closing time.'));
    setChanges((prev) => [...prev.filter((o) => o.date !== oDate), { date: oDate, open: oOpen, close: oClose }].sort((a, b) => a.date.localeCompare(b.date)));
    setODate('');
    setOOpen('');
    setOClose('');
  };

  const save = () => {
    setError('');
    const active = rows.map((r, d) => ({ ...r, d })).filter((r) => r.active);
    if (active.length === 0) return setError(t('צריך לבחור לפחות יום פעילות אחד.', 'Please choose at least one open day.'));
    const bad = active.find((r) => !r.open || !r.close || toMinutes(r.open) >= toMinutes(r.close));
    if (bad) return setError(t(`ביום ${DAY_LABELS[bad.d]} שעת הפתיחה חייבת להיות לפני שעת הסגירה.`, `On ${DAY_LABELS[bad.d]}, the opening time must be before the closing time.`));
    // שעות ברירת המחדל: הנפוצות ביותר בין הימים הפעילים. ימים ששעותיהם שונות נשמרים בנפרד.
    const counts = new Map<string, number>();
    for (const r of active) counts.set(`${r.open}|${r.close}`, (counts.get(`${r.open}|${r.close}`) ?? 0) + 1);
    const [common] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    const [open, close] = common.split('|');
    const perDay: Record<string, { open: string; close: string }> = {};
    for (const r of active) if (r.open !== open || r.close !== close) perDay[String(r.d)] = { open: r.open, close: r.close };
    onSave({ days: active.map((r) => r.d), open, close, ...(Object.keys(perDay).length ? { perDay } : {}) }, list, changes);
  };

  const dateInput = 'w-full min-w-0 bg-white border rounded-xl px-3 py-2.5 outline-none focus:ring-2';

  return (
    <div className="fixed inset-0 z-[500] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" dir={t.dir}>
      <div role="dialog" aria-modal="true" aria-labelledby="hours-title" className="bg-white rounded-[2rem] w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl flex flex-col">
        <div className="bg-gray-50 px-6 py-5 border-b border-gray-100 flex justify-between items-center sticky top-0 z-10">
          <h3 id="hours-title" className="text-xl font-extrabold text-gray-800">{t('ניהול שעות פעילות', 'Opening hours')}</h3>
          <button onClick={onClose} aria-label={t('סגור', 'Close')} className="text-gray-400 hover:text-gray-800 text-3xl transition-colors">&times;</button>
        </div>

        <div className="p-6 flex flex-col gap-6">
          <div className="bg-blue-50/50 p-5 rounded-2xl border border-blue-100 space-y-3">
            <p className="text-sm font-bold text-blue-900">{t('ימים ושעות קבועים', 'Regular days and hours')}</p>
            <p className="text-xs text-gray-600">{t('לכל יום אפשר שעת פתיחה ושעת סגירה משלו. יום שלא מסומן סגור.', 'Each day can have its own opening and closing time. An unticked day is closed.')}</p>
            <div className="space-y-2">
              {rows.map((row, d) => (
                <div key={d} className="flex items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    aria-pressed={row.active}
                    onClick={() => setRow(d, { active: !row.active })}
                    className={`w-16 sm:w-20 shrink-0 py-2 rounded-xl text-sm font-bold border-2 transition-all ${row.active ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-500 border-gray-200'}`}
                  >
                    {DAY_LABELS[d]}
                  </button>
                  <input type="time" aria-label={t(`פתיחה ביום ${DAY_LABELS[d]}`, `Opens on ${DAY_LABELS[d]}`)} disabled={!row.active} value={row.open} onChange={(e) => setRow(d, { open: e.target.value })} className={timeInput} />
                  <span className="text-gray-400" aria-hidden="true">–</span>
                  <input type="time" aria-label={t(`סגירה ביום ${DAY_LABELS[d]}`, `Closes on ${DAY_LABELS[d]}`)} disabled={!row.active} value={row.close} onChange={(e) => setRow(d, { close: e.target.value })} className={timeInput} />
                </div>
              ))}
            </div>
            <button type="button" onClick={copyToAll} className="text-sm font-bold text-blue-700 underline underline-offset-4">{t('אותן שעות לכל הימים (לפי היום הפעיל הראשון)', 'Same hours for all days (from the first open day)')}</button>
          </div>

          <div className="bg-orange-50/50 p-5 rounded-2xl border border-orange-100 space-y-4">
            <p className="text-sm font-bold text-orange-900">{t('חופשה או סגירה', 'Vacation or closure')}</p>
            {/* בטלפון התאריכים אחד מתחת לשני, כדי שהתאריך לא ייחתך */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 min-w-0">
                <label htmlFor="c-date" className="block text-xs font-bold text-gray-600 mb-1">{t('מתאריך', 'From date')}</label>
                <input id="c-date" type="date" min={today} value={cDate} onChange={(e) => setCDate(e.target.value)} className={`${dateInput} border-orange-200 focus:ring-orange-500`} />
              </div>
              <div className="flex-1 min-w-0">
                <label htmlFor="c-until" className="block text-xs font-bold text-gray-600 mb-1">{t('עד תאריך (אם זו תקופה)', 'Until date (for a period)')}</label>
                <input id="c-until" type="date" min={cDate || today} value={cUntil} onChange={(e) => setCUntil(e.target.value)} className={`${dateInput} border-orange-200 focus:ring-orange-500`} />
              </div>
            </div>
            {!cUntil && (
              <div className="flex gap-3">
                <div className="flex-1 min-w-0">
                  <label htmlFor="c-from" className="block text-xs font-bold text-gray-600 mb-1">{t('משעה (אם לא כל היום)', 'From (if not all day)')}</label>
                  <input id="c-from" type="time" value={cFrom} onChange={(e) => setCFrom(e.target.value)} className={`${dateInput} border-orange-200 focus:ring-orange-500`} />
                </div>
                <div className="flex-1 min-w-0">
                  <label htmlFor="c-to" className="block text-xs font-bold text-gray-600 mb-1">{t('עד שעה', 'Until')}</label>
                  <input id="c-to" type="time" value={cTo} onChange={(e) => setCTo(e.target.value)} className={`${dateInput} border-orange-200 focus:ring-orange-500`} />
                </div>
              </div>
            )}
            <button type="button" onClick={addClosure} className="w-full bg-orange-600 text-white font-bold py-2.5 rounded-xl hover:bg-orange-700 transition-all">{t('הוסף סגירה', 'Add closure')}</button>
            {list.length > 0 && (
              <ul className="space-y-2">
                {list.map((c, i) => (
                  <li key={`${c.date}-${i}`} className="flex items-center justify-between bg-white border border-orange-100 rounded-xl px-4 py-2 text-sm">
                    <span className="font-medium text-gray-700">
                      {c.until ? `${showDate(c.date)} ${t('עד', 'to')} ${showDate(c.until)}, ${t('כל היום', 'all day')}` : `${showDate(c.date)}, ${c.from && c.to ? `${c.from}–${c.to}` : t('כל היום', 'all day')}`}
                    </span>
                    <button type="button" onClick={() => setList((prev) => prev.filter((_, idx) => idx !== i))} className="text-red-500 font-bold px-2" aria-label={t('הסר סגירה', 'Remove closure')}>✖</button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-green-50/50 p-5 rounded-2xl border border-green-100 space-y-4">
            <p className="text-sm font-bold text-green-900">{t('שעות אחרות ביום מסוים', 'Different hours on a certain day')}</p>
            <p className="text-xs text-gray-600">{t('למשל פתיחה מאוחרת ביום אחד, או יום חד-פעמי שבדרך כלל סגור.', 'For example a late opening on one day, or a one-time day that is usually closed.')}</p>
            <div>
              <label htmlFor="o-date" className="block text-xs font-bold text-gray-600 mb-1">{t('באיזה תאריך?', 'Which date?')}</label>
              <input id="o-date" type="date" min={today} value={oDate} onChange={(e) => setODate(e.target.value)} className={`${dateInput} border-green-200 focus:ring-green-500`} />
            </div>
            <div className="flex gap-3">
              <div className="flex-1 min-w-0">
                <label htmlFor="o-open" className="block text-xs font-bold text-gray-600 mb-1">{t('פתיחה', 'Opens')}</label>
                <input id="o-open" type="time" value={oOpen} onChange={(e) => setOOpen(e.target.value)} className={`${dateInput} border-green-200 focus:ring-green-500`} />
              </div>
              <div className="flex-1 min-w-0">
                <label htmlFor="o-close" className="block text-xs font-bold text-gray-600 mb-1">{t('סגירה', 'Closes')}</label>
                <input id="o-close" type="time" value={oClose} onChange={(e) => setOClose(e.target.value)} className={`${dateInput} border-green-200 focus:ring-green-500`} />
              </div>
            </div>
            <button type="button" onClick={addOverride} className="w-full bg-green-700 text-white font-bold py-2.5 rounded-xl hover:bg-green-800 transition-all">{t('הוסף שעות לתאריך', 'Add hours for the date')}</button>
            {changes.length > 0 && (
              <ul className="space-y-2">
                {changes.map((o) => (
                  <li key={o.date} className="flex items-center justify-between bg-white border border-green-100 rounded-xl px-4 py-2 text-sm">
                    <span className="font-medium text-gray-700">{showDate(o.date)}, {o.open}–{o.close}</span>
                    <button type="button" onClick={() => setChanges((prev) => prev.filter((x) => x.date !== o.date))} className="text-red-500 font-bold px-2" aria-label={t('הסר שינוי', 'Remove change')}>✖</button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="text-xs text-gray-500">{t('תורים שכבר נקבעו בימים שסגרתם לא מתבטלים לבד. אפשר לבטל אותם ביומן, והלקוח יקבל הודעה.', 'Bookings already made on days you closed are not cancelled automatically. You can cancel them in the calendar, and the customer gets a message.')}</p>

          {error && <p role="alert" className="text-sm font-bold text-red-600 bg-red-50 rounded-xl p-3">{error}</p>}

          <button type="button" onClick={save} className="w-full bg-gray-900 text-white font-bold py-3.5 rounded-xl hover:bg-black transition-all">{t('שמור', 'Save')}</button>
        </div>
      </div>
    </div>
  );
}
