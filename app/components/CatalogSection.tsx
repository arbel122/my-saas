'use client';

import { useEffect, useState } from 'react';
import { useSiteT } from './SiteLangContext';

export type CatalogItem = { name: string; description?: string; price?: string; image?: string };
export type CatalogCategory = { id: string; name: string; items: CatalogItem[] };

type Props = {
  catalog?: CatalogCategory[];
  themeColor?: string;
  phone?: string;
  businessName?: string;
  // כותרת אחרת (למשל מוצרים של מטפל) ושם המטפל להודעת הוואטסאפ
  title?: string;
  contextName?: string;
  // מראה לפי תחום העסק (utils/site-theme.ts)
  headingClass?: string;
  cardClass?: string;
  buttonClass?: string;
  background?: string;
  /** נקרא כשלוחצים על כפתור הוואטסאפ של מוצר (לסטטיסטיקות) */
  onWhatsapp?: () => void;
};

function whatsappNumber(phone?: string) {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.startsWith('0') ? `972${digits.slice(1)}` : digits;
}

// תצוגת הקטגוריות באתר הציבורי: כפתור לכל קטגוריה שפותח את רשימת המוצרים.
export default function CatalogSection({ catalog, themeColor = '#2563eb', phone, businessName, title, contextName, headingClass = '', cardClass = 'rounded-2xl', buttonClass = 'rounded-full', background, onWhatsapp }: Props) {
  const [openId, setOpenId] = useState<string | null>(null);
  // מקש Esc סוגר את חלון הקטגוריה
  useEffect(() => {
    if (openId === null) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpenId(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openId]);
  const t = useSiteT();
  const heading = title || t('מה אנחנו מוכרים', 'What we sell');
  // קטגוריה בלי מזהה (תוכן ישן) מקבלת מזהה לפי המקום שלה, כדי שאפשר יהיה לפתוח אותה
  const categories = (catalog ?? []).filter((c) => c.name && c.items?.length > 0).map((c, i) => ({ ...c, id: c.id || `cat-${i}` }));
  if (categories.length === 0) return null;

  const active = categories.find((c) => c.id === openId);
  const wa = whatsappNumber(phone);

  return (
    <section className="py-14 md:py-20 px-4 bg-white border-t" dir={t.dir} style={background ? { backgroundColor: background } : undefined}>
      <div className="max-w-5xl mx-auto text-center">
        <h2 className={`${headingClass} text-4xl md:text-5xl text-gray-900 !mt-0 !mb-8`}>{heading}</h2>
        <div className="flex flex-wrap justify-center gap-3">
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => setOpenId(c.id)}
              className={`px-8 py-4 font-bold text-white text-lg hover:opacity-90 transition-opacity ${buttonClass}`}
              style={{ backgroundColor: themeColor }}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {active && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm cursor-pointer" onClick={() => setOpenId(null)}></div>
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto relative z-10 p-6 md:p-8">
            <button onClick={() => setOpenId(null)} aria-label={t('סגור', 'Close')} className="absolute top-4 end-4 bg-gray-100 text-gray-600 hover:bg-gray-200 w-10 h-10 rounded-full text-xl">×</button>
            <h3 className="text-3xl font-extrabold text-gray-900 text-center mb-8">{active.name}</h3>
            <div className="grid sm:grid-cols-2 gap-5">
              {active.items.map((item, i) => (
                <div key={i} className={`border border-gray-200 p-5 flex flex-col text-start ${cardClass}`}>
                  {item.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.image} alt={item.name} loading="lazy" className="w-full h-44 object-cover rounded-xl mb-3" />
                  )}
                  <h4 className="text-lg font-bold text-gray-900">{item.name}</h4>
                  {item.description && <p className="text-gray-600 text-sm mt-2 flex-grow">{item.description}</p>}
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <span className="font-extrabold text-lg" style={{ color: themeColor }}>{item.price || ''}</span>
                    {wa && (
                      <a
                        href={`https://wa.me/${wa}?text=${encodeURIComponent(t(`שלום${businessName ? ` ${businessName}` : ''}, אני מעוניין ב${item.name} (${active.name})${contextName ? ` אצל ${contextName}` : ''} שראיתי באתר.`, `Hello${businessName ? ` ${businessName}` : ''}, I am interested in ${item.name} (${active.name})${contextName ? ` from ${contextName}` : ''} that I saw on your website.`))}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={onWhatsapp}
                        className={`bg-[#15803d] hover:bg-[#166534] text-white font-bold text-sm px-4 py-2 transition-colors ${buttonClass}`}
                      >
                        {t('אני מעוניין בוואטסאפ', 'I am interested (WhatsApp)')}
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
