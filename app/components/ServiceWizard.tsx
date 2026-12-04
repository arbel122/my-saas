'use client';

import { useState } from 'react';
import { getAuthHeader } from '../utils/auth-client';
import { useUiT } from './SiteLangContext';
import { tr, type SiteLang } from '../utils/site-lang';

export type NewService = { name: string; description: string; price: string; duration: string };

type Props = {
  businessName?: string;
  industry?: string;
  onAdd: (service: NewService) => void;
  onClose: () => void;
  // השפה הראשית של האתר: ברירות המחדל שנכנסות לאתר (משך, "לפי הצעת מחיר") נכתבות בה
  siteLang?: SiteLang;
};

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

// אשף הוספת שירות עם AI: שם השירות, כמה שאלות שה-AI מתאים לשירות, ואז שירות מוכן לעריכה.
export default function ServiceWizard({ businessName, industry, onAdd, onClose, siteLang = 'he' }: Props) {
  const t = useUiT();
  const s = (he: string, en: string) => tr(siteLang, he, en);
  const [step, setStep] = useState<'name' | 'questions' | 'review'>('name');
  const [name, setName] = useState('');
  const [questions, setQuestions] = useState<string[]>([]);
  const [answers, setAnswers] = useState<string[]>([]);
  const [service, setService] = useState<NewService>({ name: '', description: '', price: '', duration: s('60 דקות', '60 minutes') });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const fetchQuestions = async () => {
    if (!name.trim()) return setError(t('נא לכתוב את שם השירות.', 'Please write the service name.'));
    setBusy(true);
    setError('');
    try {
      const data = await callCatalog({ action: 'service_questions', category: name.trim(), businessName, industry });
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
        action: 'service_generate',
        category: name.trim(),
        businessName,
        industry,
        answers: questions.map((question, i) => ({ question, answer: answers[i] })),
      });
      setService({ ...data.service, price: data.service.price || '' });
      setStep('review');
    } catch (e) {
      setError((e instanceof Error && e.message) || t('שגיאה. נסו שוב.', 'Something went wrong. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const add = () => {
    if (!service.name.trim()) return setError(t('נא לכתוב שם לשירות.', 'Please write a name for the service.'));
    onAdd({ ...service, name: service.name.trim(), price: service.price.trim() || s('לפי הצעת מחיר', 'Price on request') });
  };

  return (
    <div className="fixed inset-0 z-[500] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" dir={t.dir}>
      <div className="bg-white rounded-[2rem] w-full max-w-xl max-h-[92vh] overflow-y-auto shadow-2xl">
        <div className="bg-gray-50 px-6 py-5 border-b border-gray-100 flex justify-between items-center sticky top-0">
          <h3 className="text-xl font-extrabold text-gray-800">
            {step === 'name' && t('שירות חדש', 'New service')}
            {step === 'questions' && t(`כמה שאלות על "${name}"`, `A few questions about "${name}"`)}
            {step === 'review' && t('בדקו את השירות', 'Check the service')}
          </h3>
          <button onClick={onClose} aria-label={t('סגור', 'Close')} className="text-gray-400 hover:text-gray-800 text-3xl">&times;</button>
        </div>

        <div className="p-6 space-y-5">
          {step === 'name' && (
            <>
              <label className="block text-sm font-bold text-gray-700">{t('איך קוראים לשירות?', 'What is the service called?')}</label>
              <input className={inputCls} placeholder={t('לדוגמה: החלקה ברזילאית', 'For example: Brazilian blowout')} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
              <button onClick={fetchQuestions} disabled={busy} className="w-full bg-blue-600 text-white font-bold py-3 rounded-xl hover:bg-blue-700 disabled:opacity-60">
                {busy ? t('ה-AI מכין שאלות...', 'The AI is preparing questions...') : t('המשך', 'Continue')}
              </button>
            </>
          )}

          {step === 'questions' && (
            <>
              <p className="text-sm text-gray-500">{t('ענו בקצרה. ה-AI ישתמש רק במה שתכתבו, ולא ימציא מחיר או פרטים.', 'Answer briefly. The AI uses only what you write, and will not make up a price or details.')}</p>
              {questions.map((q, i) => (
                <div key={i}>
                  <label className="block text-sm font-bold text-gray-700 mb-1">{q}</label>
                  <textarea className={inputCls} rows={2} maxLength={1500} value={answers[i]} onChange={(e) => setAnswers((prev) => prev.map((a, idx) => (idx === i ? e.target.value : a)))} />
                </div>
              ))}
              <button onClick={generate} disabled={busy} className="w-full bg-blue-600 text-white font-bold py-3 rounded-xl hover:bg-blue-700 disabled:opacity-60">
                {busy ? t('ה-AI כותב את השירות...', 'The AI is writing the service...') : t('צור לי את השירות', 'Create the service')}
              </button>
            </>
          )}

          {step === 'review' && (
            <>
              <input className={inputCls} placeholder={t('שם השירות', 'Service name')} value={service.name} onChange={(e) => setService({ ...service, name: e.target.value })} maxLength={80} />
              <textarea className={inputCls} rows={3} placeholder={t('תיאור', 'Description')} value={service.description} onChange={(e) => setService({ ...service, description: e.target.value })} maxLength={260} />
              <div className="grid grid-cols-2 gap-3">
                <input className={inputCls} placeholder={t('מחיר (למשל 120 ₪)', 'Price (for example 120 ₪)')} value={service.price} onChange={(e) => setService({ ...service, price: e.target.value })} maxLength={30} />
                <input className={inputCls} placeholder={t('משך (למשל 45 דקות)', 'Duration (for example 45 minutes)')} value={service.duration} onChange={(e) => setService({ ...service, duration: e.target.value })} maxLength={30} />
              </div>
              <button onClick={add} className="w-full bg-gray-900 text-white font-bold py-3 rounded-xl hover:bg-black">{t('הוסף לאתר', 'Add to site')}</button>
            </>
          )}

          {error && <p className="text-sm font-bold text-red-600 bg-red-50 rounded-xl p-3">{error}</p>}
        </div>
      </div>
    </div>
  );
}
