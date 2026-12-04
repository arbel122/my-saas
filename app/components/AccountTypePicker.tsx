'use client';

import { ACCOUNT_TYPE_OPTIONS, type AccountType } from '../utils/account-type';
import { useUiT } from './SiteLangContext';

type Props = {
  value: AccountType | null;
  onChange: (value: AccountType) => void;
  legend?: string;
  required?: boolean;
};

// בחירת סוג החשבון: שלוש אפשרויות, אחת בלבד. העיצוב ב-app/ui.css.
export default function AccountTypePicker({ value, onChange, legend, required = true }: Props) {
  const t = useUiT();
  return (
    <fieldset className="ui-choices">
      <legend className="ui-label">{legend ?? t('מי אתם?', 'Who are you?')}</legend>
      {ACCOUNT_TYPE_OPTIONS.map((option) => (
        <label key={option.id} className={`ui-choice${value === option.id ? ' is-on' : ''}`}>
          <input
            type="radio"
            name="account-type"
            value={option.id}
            checked={value === option.id}
            onChange={() => onChange(option.id)}
            required={required}
          />
          <span>
            <b>{t(option.title, option.titleEn)}</b>
            <span>{t(option.text, option.textEn)}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
