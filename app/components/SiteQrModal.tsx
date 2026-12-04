'use client';

import { useEffect, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import { useUiT } from './SiteLangContext';

// קוד QR לאתר של העסק, כתמונה להדפסה (מראה, חלון ראווה, כרטיס ביקור).
// הכול נוצר בדפדפן: הכתובת לא נשלחת לשום שירות חיצוני. בלי תאריך תפוגה ובלי הפניה דרך צד שלישי.

const SIZE = 1080;
const HEIGHT = 1320;

type Props = { url: string; businessName: string; caption: string; onClose: () => void };

// מקטין את הגופן עד שהשורה נכנסת ברוחב התמונה
function fitText(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, y: number) {
  let px = size;
  const font = () => `${weight} ${px}px Arial, sans-serif`;
  ctx.font = font();
  while (px > 28 && ctx.measureText(text).width > SIZE - 120) {
    px -= 2;
    ctx.font = font();
  }
  ctx.fillText(text, SIZE / 2, y, SIZE - 120);
}

function drawPoster(canvas: HTMLCanvasElement, url: string, businessName: string, caption: string) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, SIZE, HEIGHT);
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  // הכיוון לפי הטקסט: שם וכיתוב בעברית מימין לשמאל, באנגלית משמאל לימין
  ctx.direction = /[֐-׿]/.test(businessName + caption) ? 'rtl' : 'ltr';
  fitText(ctx, businessName, 800, 72, 130);

  // ריבועים בגודל שלם כדי שהקצוות יהיו חדים, עם שוליים לבנים שהסורק צריך
  const count = qr.getModuleCount();
  const cell = Math.floor(880 / count);
  const side = cell * count;
  const left = Math.floor((SIZE - side) / 2);
  const top = 210 + Math.floor((880 - side) / 2);
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col)) ctx.fillRect(left + col * cell, top + row * cell, cell, cell);
    }
  }

  fitText(ctx, caption, 700, 52, 1200);
}

export default function SiteQrModal({ url, businessName, caption, onClose }: Props) {
  const t = useUiT();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    try {
      if (canvasRef.current) drawPoster(canvasRef.current, url, businessName, caption);
    } catch {
      setFailed(true);
    }
  }, [url, businessName, caption]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const download = () => {
    canvasRef.current?.toBlob((blob) => {
      if (!blob) return;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `QR-${businessName.replace(/[\\/:*?"<>|]+/g, '').trim() || 'site'}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }, 'image/png');
  };

  return (
    <div className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" dir={t.dir} onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="qr-title" className="bg-white rounded-3xl shadow-2xl max-w-sm w-full max-h-[95vh] overflow-y-auto p-6 relative space-y-4" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} aria-label={t('סגור', 'Close')} className="absolute top-3 end-3 bg-gray-100 text-gray-600 hover:bg-gray-200 w-10 h-10 rounded-full text-xl">×</button>
        <h2 id="qr-title" className="text-xl font-extrabold text-gray-900 pe-12">{t('קוד QR לאתר', 'QR code for your site')}</h2>
        <p className="text-sm text-gray-600">{t('הדפיסו ותלו במקום שהלקוחות רואים. סריקה בטלפון פותחת את האתר.', 'Print it and hang it where customers can see it. Scanning with a phone opens the site.')}</p>
        {failed ? (
          <p className="text-sm font-bold text-red-600">{t('לא הצלחנו ליצור את הקוד. נסו לרענן את הדף.', 'We could not create the code. Try refreshing the page.')}</p>
        ) : (
          <>
            <canvas ref={canvasRef} width={SIZE} height={HEIGHT} role="img" aria-label={t(`קוד QR לאתר של ${businessName}`, `QR code for ${businessName}'s site`)} className="w-full h-auto border border-gray-200 rounded-2xl" />
            <button onClick={download} className="w-full bg-gray-900 text-white py-3 rounded-xl font-bold hover:bg-black">{t('הורדת תמונה להדפסה', 'Download image to print')}</button>
            <p className="text-xs text-gray-500">{t('כניסות דרך הקוד יופיעו בסטטיסטיקות כ"קוד QR". מומלץ לסרוק פעם אחת לפני שמדפיסים.', 'Visits through the code show up in your stats as "QR code". Scan it once before printing.')}</p>
          </>
        )}
      </div>
    </div>
  );
}
