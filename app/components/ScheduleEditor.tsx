'use client';

import { useState } from 'react';
import { Closure, DayOverride, Schedule, hoursForDay, israelNow, toMinutes } from '@/app/utils/schedule';

const DAY_LABELS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

type Props = {
  schedule: Schedule;
  closures: Closure[];
  overrides: DayOverride[];
  onSave: (schedule: Schedule, closures: Closure[], overrides: DayOverride[]) => void;
  onClose: () => void;
};

type Row = { active: boolean; open: string; close: string };

const showDate = (date: string) => date.split('-').reverse().join('/');
const timeInput = 'w-full bg-white border border-blue-200 rounded-xl px-3 py-2.5 outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-40 disabled:bg-gray-50';

export default function ScheduleEditor({ schedule, closures, overrides, onSave, onClose }: Props) {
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
    if (!first) return setError('צריך לפחות יום פעילות אחד כדי להעתיק ממנו.');
    setError('');
    setRows((prev) => prev.map((r) => ({ ...r, open: first.open, close: first.close })));
  };

  const addClosure = () => {
    setError('');
    if (!cDate) return setError('נא לבחור את תאריך הסגירה (או את תחילת החופשה).');
    if (cUntil && cUntil < cDate) return setError('תאריך הסיום חייב להיות אחרי תאריך ההתחלה.');
    const partial = !!(cFrom || cTo);
    if (partial && cUntil && cUntil !== cDate) return setError('אפשר לסגור חלק מהיום רק ביום אחד. לתקופה בוחרים סגירה לכל היום.');
    if ((cFrom && !cTo) || (!cFrom && cTo)) return setError('כדי לסגור טווח שעות צריך למלא גם "משעה" וגם "עד שעה".');
    if (cFrom && cTo && toMinutes(cFrom) >= toMinutes(cTo)) return setError('שעת הסיום חייבת להיות אחרי שעת ההתחלה.');
    const entry: Closure = { date: cDate, ...(cUntil && cUntil !== cDate ? { until: cUntil } : {}), ...(cFrom && cTo ? { from: cFrom, to: cTo } : {}) };
    setList((prev) => [...prev, entry].sort((a, b) => a.date.localeCompare(b.date)));
    setCDate('');
    setCUntil('');
    setCFrom('');
    setCTo('');
  };

  const addOverride = () => {
    setError('');
    if (!oDate) return setError('נא לבחור באיזה תאריך השעות שונות.');
    if (!oOpen || !oClose) return setError('נא למלא שעת פתיחה ושעת סגירה לתאריך הזה.');
    if (toMinutes(oOpen) >= toMinutes(oClose)) return setError('שעת הפתיחה חייבת להיות לפני שעת הסגירה.');
    setChanges((prev) => [...prev.filter((o) => o.date !== oDate), { date: oDate, open: oOpen, close: oClose }].sort((a, b) => a.date.localeCompare(b.date)));
    setODate('');
    setOOpen('');
    setOClose('');
  };

  const save = () => {
    setError('');
    const active = rows.map((r, d) => ({ ...r, d })).filter((r) => r.active);
    if (active.length === 0) return setError('צריך לבחור לפחות יום פעילות אחד.');
    const bad = active.find((r) => !r.open || !r.close || toMinutes(r.open) >= toMinutes(r.close));
    if (bad) return setError(`ביום ${DAY_LABELS[bad.d]} שעת הפתיחה חייבת להיות לפני שעת הסגירה.`);
    // שעות ברירת המחדל: הנפוצות ביותר בין הימים הפעילים. ימים ששעותיהם שונות נשמרים בנפרד.
    const counts = new Map<string, number>();
    for (const r of active) counts.set(`${r.open}|${r.close}`, (counts.get(`${r.open}|${r.close}`) ?? 0) + 1);
    const [common] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    const [open, close] = common.split('|');
    const perDay: Record<string, { open: string; close: string }> = {};
    for (const r of active) if (r.open !== open || r.close !== close) perDay[String(r.d)] = { open: r.open, close: r.close };
    onSave({ days: active.map((r) => r.d), open, close, ...(Object.keys(perDay).length ? { perDay } : {}) }, list, changes);
  };

  const dateInput = 'w-full bg-white border rounded-xl px-3 py-2.5 outline-none focus:ring-2';

  return (
    <div className="fixed inset-0 z-[500] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" dir="rtl">
      <div role="dialog" aria-modal="true" aria-labelledby="hours-title" className="bg-white rounded-[2rem] w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl flex flex-col">
        <div className="bg-gray-50 px-6 py-5 border-b border-gray-100 flex justify-between items-center sticky top-0 z-10">
          <h3 id="hours-title" className="text-xl font-extrabold text-gray-800">ניהול שעות פעילות</h3>
          <button onClick={onClose} aria-label="סגור" className="text-gray-400 hover:text-gray-800 text-3xl transition-colors">&times;</button>
        </div>

        <div className="p-6 flex flex-col gap-6">
          <div className="bg-blue-50/50 p-5 rounded-2xl border border-blue-100 space-y-3">
            <p className="text-sm font-bold text-blue-900">ימים ושעות קבועים</p>
            <p className="text-xs text-gray-600">לכל יום אפשר שעת פתיחה ושעת סגירה משלו. יום שלא מסומן סגור.</p>
            <div className="space-y-2">
              {rows.map((row, d) => (
                <div key={d} className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={row.active}
                    onClick={() => setRow(d, { active: !row.active })}
                    className={`w-20 shrink-0 py-2 rounded-xl text-sm font-bold border-2 transition-all ${row.active ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-500 border-gray-200'}`}
                  >
                    {DAY_LABELS[d]}
                  </button>
                  <input type="time" aria-label={`פתיחה ביום ${DAY_LABELS[d]}`} disabled={!row.active} value={row.open} onChange={(e) => setRow(d, { open: e.target.value })} className={timeInput} />
                  <span className="text-gray-400" aria-hidden="true">–</span>
                  <input type="time" aria-label={`סגירה ביום ${DAY_LABELS[d]}`} disabled={!row.active} value={row.close} onChange={(e) => setRow(d, { close: e.target.value })} className={timeInput} />
                </div>
              ))}
            </div>
            <button type="button" onClick={copyToAll} className="text-sm font-bold text-blue-700 underline underline-offset-4">אותן שעות לכל הימים (לפי היום הפעיל הראשון)</button>
          </div>

          <div className="bg-orange-50/50 p-5 rounded-2xl border border-orange-100 space-y-4">
            <p className="text-sm font-bold text-orange-900">חופשה או סגירה</p>
            <div className="flex gap-3">
              <div className="flex-1 min-w-0">
                <label htmlFor="c-date" className="block text-xs font-bold text-gray-600 mb-1">מתאריך</label>
                <input id="c-date" type="date" min={today} value={cDate} onChange={(e) => setCDate(e.target.value)} className={`${dateInput} border-orange-200 focus:ring-orange-500`} />
              </div>
              <div className="flex-1 min-w-0">
                <label htmlFor="c-until" className="block text-xs font-bold text-gray-600 mb-1">עד תאריך (אם זו תקופה)</label>
                <input id="c-until" type="date" min={cDate || today} value={cUntil} onChange={(e) => setCUntil(e.target.value)} className={`${dateInput} border-orange-200 focus:ring-orange-500`} />
              </div>
            </div>
            {!cUntil && (
              <div className="flex gap-3">
                <div className="flex-1 min-w-0">
                  <label htmlFor="c-from" className="block text-xs font-bold text-gray-600 mb-1">משעה (אם לא כל היום)</label>
                  <input id="c-from" type="time" value={cFrom} onChange={(e) => setCFrom(e.target.value)} className={`${dateInput} border-orange-200 focus:ring-orange-500`} />
                </div>
                <div className="flex-1 min-w-0">
                  <label htmlFor="c-to" className="block text-xs font-bold text-gray-600 mb-1">עד שעה</label>
                  <input id="c-to" type="time" value={cTo} onChange={(e) => setCTo(e.target.value)} className={`${dateInput} border-orange-200 focus:ring-orange-500`} />
                </div>
              </div>
            )}
            <button type="button" onClick={addClosure} className="w-full bg-orange-600 text-white font-bold py-2.5 rounded-xl hover:bg-orange-700 transition-all">הוסף סגירה</button>
            {list.length > 0 && (
              <ul className="space-y-2">
                {list.map((c, i) => (
                  <li key={`${c.date}-${i}`} className="flex items-center justify-between bg-white border border-orange-100 rounded-xl px-4 py-2 text-sm">
                    <span className="font-medium text-gray-700">
                      {c.until ? `${showDate(c.date)} עד ${showDate(c.until)}, כל היום` : `${showDate(c.date)}, ${c.from && c.to ? `${c.from}–${c.to}` : 'כל היום'}`}
                    </span>
                    <button type="button" onClick={() => setList((prev) => prev.filter((_, idx) => idx !== i))} className="text-red-500 font-bold px-2" aria-label="הסר סגירה">✖</button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-green-50/50 p-5 rounded-2xl border border-green-100 space-y-4">
            <p className="text-sm font-bold text-green-900">שעות אחרות ביום מסוים</p>
            <p className="text-xs text-gray-600">למשל פתיחה מאוחרת ביום אחד, או יום חד-פעמי שבדרך כלל סגור.</p>
            <div>
              <label htmlFor="o-date" className="block text-xs font-bold text-gray-600 mb-1">באיזה תאריך?</label>
              <input id="o-date" type="date" min={today} value={oDate} onChange={(e) => setODate(e.target.value)} className={`${dateInput} border-green-200 focus:ring-green-500`} />
            </div>
            <div className="flex gap-3">
              <div className="flex-1 min-w-0">
                <label htmlFor="o-open" className="block text-xs font-bold text-gray-600 mb-1">פתיחה</label>
                <input id="o-open" type="time" value={oOpen} onChange={(e) => setOOpen(e.target.value)} className={`${dateInput} border-green-200 focus:ring-green-500`} />
              </div>
              <div className="flex-1 min-w-0">
                <label htmlFor="o-close" className="block text-xs font-bold text-gray-600 mb-1">סגירה</label>
                <input id="o-close" type="time" value={oClose} onChange={(e) => setOClose(e.target.value)} className={`${dateInput} border-green-200 focus:ring-green-500`} />
              </div>
            </div>
            <button type="button" onClick={addOverride} className="w-full bg-green-700 text-white font-bold py-2.5 rounded-xl hover:bg-green-800 transition-all">הוסף שעות לתאריך</button>
            {changes.length > 0 && (
              <ul className="space-y-2">
                {changes.map((o) => (
                  <li key={o.date} className="flex items-center justify-between bg-white border border-green-100 rounded-xl px-4 py-2 text-sm">
                    <span className="font-medium text-gray-700">{showDate(o.date)}, {o.open}–{o.close}</span>
                    <button type="button" onClick={() => setChanges((prev) => prev.filter((x) => x.date !== o.date))} className="text-red-500 font-bold px-2" aria-label="הסר שינוי">✖</button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="text-xs text-gray-500">תורים שכבר נקבעו בימים שסגרתם לא מתבטלים לבד. אפשר לבטל אותם ביומן, והלקוח יקבל הודעה.</p>

          {error && <p role="alert" className="text-sm font-bold text-red-600 bg-red-50 rounded-xl p-3">{error}</p>}

          <button type="button" onClick={save} className="w-full bg-gray-900 text-white font-bold py-3.5 rounded-xl hover:bg-black transition-all">שמור</button>
        </div>
      </div>
    </div>
  );
}
