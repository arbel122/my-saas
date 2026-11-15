'use client';

import { useId, useState } from 'react';

type Props = {
  label: string;
  hint?: string;
  placeholder?: string;
  // הערך נשמר כמחרוזת מופרדת בפסיקים, כדי ששאר הקוד (שמפצל לפי פסיקים) ימשיך לעבוד כמו קודם
  value: string;
  onChange: (value: string) => void;
  max?: number;
};

const SPLIT = /[,\n،;]/;
const toItems = (value: string) => value.split(SPLIT).map((s) => s.trim()).filter(Boolean);

// שדה של כמה פריטים נפרדים (שירותים, קטגוריות): כל פריט הופך ל"תגית" כשלוחצים Enter או פסיק,
// או כשיוצאים מהשדה. כך לא צריך לזכור להפריד בפסיקים, ורואים בבירור מה ייצא כפריט נפרד.
export default function TagInput({ label, hint, placeholder, value, onChange, max = 12 }: Props) {
  const id = useId();
  const hintId = `${id}-hint`;
  const [draft, setDraft] = useState('');
  const items = toItems(value);

  const add = (text: string) => {
    const fresh = toItems(text).filter((t) => !items.includes(t));
    if (fresh.length === 0) return;
    onChange([...items, ...fresh].slice(0, max).join(', '));
  };

  const commitDraft = () => {
    if (!draft.trim()) return;
    add(draft);
    setDraft('');
  };

  const remove = (index: number) => onChange(items.filter((_, i) => i !== index).join(', '));

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-bold text-gray-700 mb-1.5">{label}</label>
      <div className="w-full p-2 rounded-xl border border-gray-200 bg-gray-50 focus-within:border-blue-500 focus-within:bg-white transition-colors flex flex-wrap items-center gap-2">
        {items.map((item, i) => (
          <span key={`${item}-${i}`} className="inline-flex items-center gap-1 bg-white border border-gray-200 text-gray-800 text-sm font-bold rounded-lg ps-3 pe-1 py-1">
            {item}
            <button type="button" onClick={() => remove(i)} aria-label={`הסרת ${item}`} className="w-7 h-7 rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-900 text-lg leading-none">×</button>
          </span>
        ))}
        {items.length < max && (
          <input
            id={id}
            type="text"
            value={draft}
            placeholder={items.length === 0 ? placeholder : 'עוד אחד...'}
            aria-describedby={hint ? hintId : undefined}
            enterKeyHint="enter"
            onChange={(e) => {
              const text = e.target.value;
              // פסיק (או הדבקה של כמה פריטים) סוגר את הפריט מיד
              if (SPLIT.test(text)) {
                add(text);
                setDraft('');
              } else {
                setDraft(text);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitDraft();
              } else if (e.key === 'Backspace' && !draft && items.length > 0) {
                remove(items.length - 1);
              }
            }}
            onBlur={commitDraft}
            className="flex-1 min-w-[10rem] p-2 bg-transparent text-gray-800 outline-none font-medium text-sm"
          />
        )}
      </div>
      {hint && <p id={hintId} className="text-xs text-gray-500 mt-1.5">{hint}</p>}
    </div>
  );
}
