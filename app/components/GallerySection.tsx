'use client';

import { useEffect, useState } from 'react';
import { useSiteT } from './SiteLangContext';

export const MAX_GALLERY_IMAGES = 24;

type Props = {
  images: string[];
  headingClass: string;
  cardClass: string;
  buttonClass: string;
  themeColor: string;
  // מצב עריכה (בעורך): אפשר להוסיף, להזיז ולמחוק תמונות
  editable?: boolean;
  onChange?: (images: string[]) => void;
  onUpload?: (file: File) => Promise<string | null>;
};

// גלריית תמונות של העסק: עבודות, המקום, מוצרים. לחיצה על תמונה פותחת אותה בגדול.
export default function GallerySection({ images, headingClass, cardClass, buttonClass, themeColor, editable = false, onChange, onUpload }: Props) {
  const [open, setOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const t = useSiteT();
  const ltr = t.lang === 'en';

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null);
      // בעברית "הבאה" נמצאת משמאל, ובאנגלית מימין
      const next = ltr ? 'ArrowRight' : 'ArrowLeft';
      const prev = ltr ? 'ArrowLeft' : 'ArrowRight';
      if (e.key === next) setOpen((i) => (i === null ? i : (i + 1) % images.length));
      if (e.key === prev) setOpen((i) => (i === null ? i : (i - 1 + images.length) % images.length));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, images.length, ltr]);

  if (!editable && images.length === 0) return null;

  const addFiles = async (files: FileList | null) => {
    if (!files || !onUpload || !onChange) return;
    const room = MAX_GALLERY_IMAGES - images.length;
    if (room <= 0) return alert(t(`אפשר עד ${MAX_GALLERY_IMAGES} תמונות בגלריה.`, `The gallery can have up to ${MAX_GALLERY_IMAGES} images.`));
    setBusy(true);
    const added: string[] = [];
    for (const file of Array.from(files).slice(0, room)) {
      const url = await onUpload(file);
      if (url) added.push(url);
    }
    setBusy(false);
    if (added.length) onChange([...images, ...added]);
  };

  const move = (from: number, to: number) => {
    if (!onChange || to < 0 || to >= images.length) return;
    const next = [...images];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };

  return (
    <section className="py-16 md:py-24 px-4 bg-white" aria-labelledby="gallery-title">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-end justify-between gap-4 mb-8">
          <h2 id="gallery-title" className={`${headingClass} text-4xl md:text-5xl text-gray-900 !m-0`}>{t('גלריה', 'Gallery')}</h2>
          {editable && (
            <label className={`inline-flex items-center px-5 py-2.5 font-bold text-sm text-white cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 ${buttonClass} ${busy ? 'opacity-60' : ''}`} style={{ backgroundColor: themeColor }}>
              {busy ? t('מעלה...', 'Uploading...') : t('הוספת תמונות', 'Add images')}
              <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
            </label>
          )}
        </div>

        {images.length === 0 ? (
          <p className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center text-gray-500">
            {t(`הוסיפו תמונות של העבודות, של המקום או של המוצרים (עד ${MAX_GALLERY_IMAGES}). החלק הזה יופיע באתר רק אם יש בו תמונות.`, `Add images of your work, your place or your products (up to ${MAX_GALLERY_IMAGES}). This part shows on the site only if it has images.`)}
          </p>
        ) : (
          <ul className="grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-4 list-none p-0 m-0">
            {images.map((src, i) => (
              <li key={`${src}-${i}`} className="relative">
                <button type="button" onClick={() => setOpen(i)} className={`block w-full overflow-hidden bg-gray-100 ${cardClass}`} aria-label={t(`הגדלת תמונה ${i + 1}`, `Enlarge image ${i + 1}`)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" loading="lazy" className="w-full aspect-square object-cover" />
                </button>
                {editable && (
                  <div className="absolute top-2 left-2 flex gap-1.5">
                    <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={t('הזזה אחורה', 'Move back')} className="bg-white/95 text-gray-700 w-8 h-8 rounded-full shadow disabled:opacity-40">‹</button>
                    <button type="button" onClick={() => move(i, i + 1)} disabled={i === images.length - 1} aria-label={t('הזזה קדימה', 'Move forward')} className="bg-white/95 text-gray-700 w-8 h-8 rounded-full shadow disabled:opacity-40">›</button>
                    <button type="button" onClick={() => onChange?.(images.filter((_, j) => j !== i))} aria-label={t('מחיקת תמונה', 'Delete image')} className="bg-white/95 text-red-600 w-8 h-8 rounded-full shadow">×</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {open !== null && images[open] && (
        <div className="fixed inset-0 z-[300] bg-black/90 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={t('תמונה מהגלריה', 'Gallery image')} onClick={() => setOpen(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={images[open]} alt="" className="max-w-full max-h-[85vh] object-contain rounded-lg" onClick={(e) => e.stopPropagation()} />
          <button type="button" onClick={() => setOpen(null)} aria-label={t('סגירה', 'Close')} className="absolute top-4 end-4 bg-white/90 text-gray-900 w-11 h-11 rounded-full text-2xl leading-none">×</button>
          {images.length > 1 && (
            <div className="absolute bottom-6 inset-x-0 flex justify-center gap-3" onClick={(e) => e.stopPropagation()}>
              <button type="button" onClick={() => setOpen((open - 1 + images.length) % images.length)} className="bg-white/90 text-gray-900 font-bold px-5 py-2.5 rounded-full">{t('הקודמת', 'Previous')}</button>
              <span className="text-white/80 self-center text-sm" dir="ltr">{open + 1} / {images.length}</span>
              <button type="button" onClick={() => setOpen((open + 1) % images.length)} className="bg-white/90 text-gray-900 font-bold px-5 py-2.5 rounded-full">{t('הבאה', 'Next')}</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
