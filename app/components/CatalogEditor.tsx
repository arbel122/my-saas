'use client';

import { useState } from 'react';
import type { CatalogCategory, CatalogItem } from './CatalogSection';
import { getAuthHeader } from '../utils/auth-client';
import { uploadSiteAssetWithError } from '../utils/upload';
import { useUiT } from './SiteLangContext';

type Props = {
  catalog: CatalogCategory[];
  onChange: (catalog: CatalogCategory[]) => void;
  themeColor?: string;
  businessName?: string;
  industry?: string;
  title?: string;
  subtitle?: string;
};

type Step = 'closed' | 'name' | 'questions' | 'review';

async function callCatalog(payload: Record<string, unknown>) {
  const res = await fetch('/api/catalog', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await getAuthHeader()) },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  // בלי הודעה מהשרת: ההודעה הכללית מוצגת בשפת הממשק
  if (!res.ok) throw new Error(data.error || '');
  return data;
}

const inputCls = 'w-full p-3 rounded-xl border border-gray-200 bg-gray-50 outline-none focus:border-blue-500 focus:bg-white text-sm';

// עורך הקטגוריות בעורך האתר: אשף AI ליצירת קטגוריה חדשה, ועריכה ידנית של קיימות.
export default function CatalogEditor({ catalog, onChange, themeColor = '#2563eb', businessName, industry, title, subtitle }: Props) {
  const t = useUiT();
  const heading = title ?? t('מה אנחנו מוכרים', 'What we sell');
  const intro = subtitle ?? t('לעסקים שמוכרים מוצרים: הוסיפו קטגוריה, ענו על כמה שאלות, וה-AI יבנה את רשימת המוצרים.', 'For businesses that sell products: add a category, answer a few questions, and the AI will build the product list.');
  const [step, setStep] = useState<Step>('closed');
  const [draft, setDraft] = useState<CatalogCategory>({ id: '', name: '', items: [] });
  const [isNew, setIsNew] = useState(true);
  // מיקום הקטגוריה שבעריכה: לפי מיקום ולא לפי id, כי לקטגוריות שנבנו בטופס הפתיחה לפעמים אין id
  const [editIndex, setEditIndex] = useState(-1);
  const [questions, setQuestions] = useState<string[]>([]);
  const [answers, setAnswers] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);

  const close = () => { setStep('closed'); setError(''); setBusy(false); };

  const startNew = () => {
    setDraft({ id: '', name: '', items: [] });
    setIsNew(true);
    setQuestions([]);
    setAnswers([]);
    setError('');
    setStep('name');
  };

  const editExisting = (category: CatalogCategory, index: number) => {
    setDraft({ ...category, items: category.items.map((i) => ({ ...i })) });
    setIsNew(false);
    setEditIndex(index);
    setError('');

    // קטגוריה ריקה (נוצרה בטופס הפתיחה): ישר לשאלות ה-AI, כדי שיבנה את המוצרים
    if (category.items.length === 0) {
      setQuestions([]);
      setAnswers([]);
      setStep('name');
      fetchQuestions(category.name);
      return;
    }
    setStep('review');
  };

  const fetchQuestions = async (nameOverride?: string) => {
    const categoryName = (nameOverride ?? draft.name).trim();
    if (!categoryName) return setError(t('נא לכתוב שם לקטגוריה.', 'Please write a name for the category.'));
    setBusy(true);
    setError('');
    try {
      const data = await callCatalog({ action: 'questions', category: categoryName, businessName, industry });
      setQuestions(data.questions);
      setAnswers(data.questions.map(() => ''));
      setStep('questions');
    } catch (e) {
      setError((e instanceof Error && e.message) || t('שגיאה. נסו שוב.', 'Something went wrong. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const generate = async () => {
    setBusy(true);
    setError('');
    try {
      const data = await callCatalog({
        action: 'generate',
        category: draft.name,
        businessName,
        industry,
        answers: questions.map((question, i) => ({ question, answer: answers[i] })),
      });
      setDraft((d) => ({ ...d, items: data.items }));
      setStep('review');
    } catch (e) {
      setError((e instanceof Error && e.message) || t('שגיאה. נסו שוב.', 'Something went wrong. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const updateItem = (index: number, field: keyof CatalogItem, value: string) =>
    setDraft((d) => ({ ...d, items: d.items.map((item, i) => (i === index ? { ...item, [field]: value } : item)) }));

  const uploadImage = async (index: number, file: File | undefined) => {
    if (!file) return;
    setUploadingIndex(index);
    setError('');
    const { url, error: uploadError } = await uploadSiteAssetWithError(file);
    setUploadingIndex(null);
    if (url) updateItem(index, 'image', url);
    else setError(uploadError || t('שגיאה בהעלאת התמונה.', 'Could not upload the image.'));
  };

  const save = () => {
    const items = draft.items.filter((i) => i.name.trim());
    if (!draft.name.trim()) return setError(t('נא לכתוב שם לקטגוריה.', 'Please write a name for the category.'));
    if (items.length === 0) return setError(t('צריך לפחות מוצר אחד בקטגוריה.', 'A category needs at least one product.'));
    const category = { ...draft, name: draft.name.trim(), items, id: draft.id || `cat-${Date.now()}` };
    onChange(isNew ? [...catalog, category] : catalog.map((c, i) => (i === editIndex ? category : c)));
    close();
  };

  const remove = () => {
    if (!confirm(t(`למחוק את הקטגוריה "${draft.name}"?`, `Delete the category "${draft.name}"?`))) return;
    onChange(catalog.filter((_, i) => i !== editIndex));
    close();
  };

  return (
    <div className="py-16 px-4 bg-gray-50 border-t border-gray-100" dir={t.dir}>
      <div className="max-w-5xl mx-auto text-center">
        <h2 className="text-3xl font-extrabold text-gray-900 mb-3">{heading}</h2>
        <p className="text-gray-500 mb-8 text-sm">{intro}</p>

        <div className="flex flex-wrap justify-center gap-3">
          {catalog.map((c, i) => (
            <button
              key={c.id || `cat-${i}`}
              onClick={() => editExisting(c, i)}
              className="px-6 py-3 rounded-full font-bold text-white shadow-md hover:shadow-xl transition-all"
              style={{ backgroundColor: themeColor }}
              title={t('לחצו לעריכה', 'Click to edit')}
            >
              {c.name} {c.items.length === 0 ? t('הוסיפו מוצרים', 'Add products') : t('עריכה', 'Edit')}
            </button>
          ))}
          <button onClick={startNew} className="bg-white border-2 border-dashed border-gray-300 text-gray-600 hover:border-gray-500 hover:text-gray-900 font-bold px-6 py-3 rounded-full transition-all">
            {t('הוסף קטגוריית מוצרים (AI)', 'Add a product category (AI)')}
          </button>
        </div>
      </div>

      {step !== 'closed' && (
        <div className="fixed inset-0 z-[500] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-[2rem] w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="bg-gray-50 px-6 py-5 border-b border-gray-100 flex justify-between items-center sticky top-0">
              <h3 className="text-xl font-extrabold text-gray-800">
                {step === 'name' && t('קטגוריה חדשה', 'New category')}
                {step === 'questions' && t(`כמה שאלות על "${draft.name}"`, `A few questions about "${draft.name}"`)}
                {step === 'review' && (isNew ? t('בדקו את המוצרים', 'Check the products') : t('עריכת קטגוריה', 'Edit category'))}
              </h3>
              <button onClick={close} className="text-gray-400 hover:text-gray-800 text-3xl">&times;</button>
            </div>

            <div className="p-6 space-y-5">
              {step === 'name' && (
                <>
                  <label className="block text-sm font-bold text-gray-700">{t('איך תקראו לקטגוריה? (זה יהיה שם הכפתור באתר)', 'What will you call the category? (This is the button name on the site)')}</label>
                  <input className={inputCls} placeholder={t('לדוגמה: מטענים ניידים', 'For example: Power banks')} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} maxLength={60} />
                  <button onClick={() => fetchQuestions()} disabled={busy} className="w-full bg-blue-600 text-white font-bold py-3 rounded-xl hover:bg-blue-700 disabled:opacity-60">
                    {busy ? t('ה-AI מכין שאלות...', 'The AI is preparing questions...') : t('המשך', 'Continue')}
                  </button>
                </>
              )}

              {step === 'questions' && (
                <>
                  <p className="text-sm text-gray-500">{t('ענו בקצרה. ה-AI ישתמש רק במה שתכתבו, ולא ימציא מוצרים או מחירים.', 'Answer briefly. The AI uses only what you write, and will not make up products or prices.')}</p>
                  {questions.map((q, i) => (
                    <div key={i}>
                      <label className="block text-sm font-bold text-gray-700 mb-1">{q}</label>
                      <textarea className={inputCls} rows={3} maxLength={1500} value={answers[i]} onChange={(e) => setAnswers((prev) => prev.map((a, idx) => (idx === i ? e.target.value : a)))} />
                    </div>
                  ))}
                  <button onClick={generate} disabled={busy} className="w-full bg-blue-600 text-white font-bold py-3 rounded-xl hover:bg-blue-700 disabled:opacity-60">
                    {busy ? t('ה-AI יוצר את המוצרים...', 'The AI is creating the products...') : t('צור לי את המוצרים', 'Create the products')}
                  </button>
                </>
              )}

              {step === 'review' && (
                <>
                  {!isNew && (
                    <input className={inputCls} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} maxLength={60} placeholder={t('שם הקטגוריה', 'Category name')} />
                  )}
                  <div className="space-y-4">
                    {draft.items.map((item, i) => (
                      <div key={i} className="border border-gray-200 rounded-2xl p-4 space-y-2 relative">
                        <button onClick={() => setDraft((d) => ({ ...d, items: d.items.filter((_, idx) => idx !== i) }))} className="absolute top-3 end-3 text-red-500 font-bold" aria-label={t('הסר מוצר', 'Remove product')}>×</button>
                        <input className={inputCls} placeholder={t('שם המוצר', 'Product name')} value={item.name} onChange={(e) => updateItem(i, 'name', e.target.value)} maxLength={80} />
                        <textarea className={inputCls} rows={2} placeholder={t('תיאור קצר', 'Short description')} value={item.description || ''} onChange={(e) => updateItem(i, 'description', e.target.value)} maxLength={200} />
                        <input className={inputCls} placeholder={t('מחיר (למשל 79 ₪)', 'Price (for example 79 ₪)')} value={item.price || ''} onChange={(e) => updateItem(i, 'price', e.target.value)} maxLength={30} />
                        <div className="flex items-center gap-3 pt-1">
                          {item.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={item.image} alt="" className="w-16 h-16 object-cover rounded-lg border border-gray-200" />
                          ) : (
                            <div className="w-16 h-16 rounded-lg bg-gray-100 flex items-center justify-center text-2xl text-gray-300" aria-hidden="true"></div>
                          )}
                          <label className="cursor-pointer text-sm font-bold text-blue-600 hover:underline">
                            {uploadingIndex === i ? t('מעלה...', 'Uploading...') : item.image ? t('החלף תמונה', 'Replace image') : t('הוסף תמונה למוצר', 'Add product image')}
                            <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={uploadingIndex !== null} onChange={(e) => { uploadImage(i, e.target.files?.[0]); e.target.value = ''; }} />
                          </label>
                          {item.image && <button type="button" onClick={() => updateItem(i, 'image', '')} className="text-xs text-red-500 font-bold">{t('הסר תמונה', 'Remove image')}</button>}
                        </div>
                      </div>
                    ))}
                  </div>
                  <button onClick={() => setDraft((d) => ({ ...d, items: [...d.items, { name: '', description: '', price: '' }] }))} className="w-full border-2 border-dashed border-gray-300 text-gray-600 font-bold py-3 rounded-xl hover:border-gray-500">
                    {t('הוסף מוצר', 'Add product')}
                  </button>
                  <div className="flex gap-3">
                    <button onClick={save} className="flex-1 bg-gray-900 text-white font-bold py-3 rounded-xl hover:bg-black">{isNew ? t('הוסף לאתר', 'Add to site') : t('שמור', 'Save')}</button>
                    {!isNew && <button onClick={remove} className="px-5 bg-red-50 text-red-600 font-bold rounded-xl hover:bg-red-100">{t('מחק קטגוריה', 'Delete category')}</button>}
                  </div>
                </>
              )}

              {error && <p className="text-sm font-bold text-red-600 bg-red-50 rounded-xl p-3">{error}</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
