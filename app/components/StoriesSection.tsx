'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSiteT } from './SiteLangContext';

export type StoryGroup = { title: string; images: string[] };

// רק קבוצות תקינות: שם ולפחות תמונה אחת
export function cleanStories(input: unknown): StoryGroup[] {
  if (!Array.isArray(input)) return [];
  return input
    .map((g) => {
      const group = (g ?? {}) as { title?: unknown; images?: unknown };
      return {
        title: typeof group.title === 'string' ? group.title : '',
        images: Array.isArray(group.images) ? group.images.filter((src): src is string => typeof src === 'string' && src.length > 0) : [],
      };
    })
    .filter((g) => g.images.length > 0);
}

const STORY_MS = 5000; // כל תמונה מוצגת 5 שניות ואז עוברת לבאה, כמו באינסטגרם

// סטוריז באתר העסק: עיגולים עם שם, ולחיצה פותחת צפייה במסך מלא
export default function StoriesSection({ stories, themeColor }: { stories: StoryGroup[]; themeColor: string }) {
  const t = useSiteT();
  const [group, setGroup] = useState<number | null>(null);
  const [image, setImage] = useState(0);

  const close = useCallback(() => setGroup(null), []);

  const next = useCallback(() => {
    if (group === null) return;
    if (image < stories[group].images.length - 1) setImage(image + 1);
    else if (group < stories.length - 1) { setGroup(group + 1); setImage(0); }
    else setGroup(null);
  }, [group, image, stories]);

  const prev = useCallback(() => {
    if (group === null) return;
    if (image > 0) setImage(image - 1);
    else if (group > 0) { setGroup(group - 1); setImage(stories[group - 1].images.length - 1); }
  }, [group, image, stories]);

  // מעבר אוטומטי לתמונה הבאה
  useEffect(() => {
    if (group === null) return;
    const timer = setTimeout(next, STORY_MS);
    return () => clearTimeout(timer);
  }, [group, image, next]);

  // מקלדת: Esc סוגר, חיצים מעבירים. והדף מאחור לא נגלל בזמן הצפייה
  useEffect(() => {
    if (group === null) return;
    const rtl = t.dir === 'rtl';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') (rtl ? next : prev)();
      else if (e.key === 'ArrowRight') (rtl ? prev : next)();
    };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [group, next, prev, close, t.dir]);

  if (stories.length === 0) return null;
  const open = group !== null ? stories[group] : null;
  // בעברית "הבא" בצד שמאל, באנגלית בצד ימין
  const nextSide = t.dir === 'rtl' ? 'left-0' : 'right-0';
  const prevSide = t.dir === 'rtl' ? 'right-0' : 'left-0';

  return (
    <>
      <div className="py-8 bg-white" dir={t.dir}>
        <div className="max-w-5xl mx-auto px-4 flex gap-5 overflow-x-auto items-start">
          {stories.map((s, i) => (
            <button
              key={i}
              type="button"
              onClick={() => { setGroup(i); setImage(0); }}
              className="flex flex-col items-center gap-2 w-[84px] shrink-0"
              aria-label={t(`צפייה בסטורי: ${s.title}`, `View story: ${s.title}`)}
            >
              <span className="block w-[76px] h-[76px] rounded-full p-[3px] shadow-md" style={{ background: `linear-gradient(to top right, ${themeColor}, #fcd34d)` }}>
                <span className="block w-full h-full rounded-full border-[3px] border-white overflow-hidden bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.images[0]} alt="" loading="lazy" className="w-full h-full object-cover" />
                </span>
              </span>
              <span className="text-xs font-bold text-center text-gray-700 w-full line-clamp-2 leading-tight break-words">{s.title}</span>
            </button>
          ))}
        </div>
      </div>

      {open && group !== null && (
        <div className="fixed inset-0 z-[400] bg-black flex items-center justify-center" dir={t.dir} role="dialog" aria-modal="true" aria-label={open.title}>
          <div className="absolute top-0 inset-x-0 z-30 px-3 pt-3 max-w-md mx-auto">
            <div className="flex gap-1 w-full" dir="ltr">
              {open.images.map((_, i) => (
                <div key={i} className={`h-1 flex-1 rounded-full ${i <= image ? 'bg-white' : 'bg-white/30'}`} />
              ))}
            </div>
            <div className="flex items-center justify-between mt-3">
              <span className="text-white font-bold drop-shadow">{open.title}</span>
              <button type="button" onClick={close} className="text-white text-4xl leading-none px-2" aria-label={t('סגירה', 'Close')}>&times;</button>
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={`${group}-${image}`} src={open.images[image]} alt={open.title} className="max-w-full max-h-full object-contain select-none" />
          {/* לחיצה על צד המסך: חצי אחד אחורה, חצי אחד קדימה */}
          <button type="button" onClick={prev} className={`absolute top-16 bottom-0 ${prevSide} w-1/3 z-20`} aria-label={t('התמונה הקודמת', 'Previous image')} />
          <button type="button" onClick={next} className={`absolute top-16 bottom-0 ${nextSide} w-2/3 z-20`} aria-label={t('התמונה הבאה', 'Next image')} />
        </div>
      )}
    </>
  );
}
