import type { SiteLang } from './site-lang';

// כלל הסיסמה באתר: לפחות 6 תווים, אות אחת באנגלית וספרה אחת.
// הבדיקה כאן היא להודעה ברורה למשתמש. את האכיפה האמיתית כדאי להגדיר גם ב-Supabase (Authentication, Password requirements).
export const PASSWORD_RULE_TEXT = 'לפחות 6 תווים, כולל אות אחת באנגלית וספרה אחת.';
export const PASSWORD_RULE_TEXT_EN = 'At least 6 characters, including one English letter and one digit.';

export function passwordRuleText(lang: SiteLang = 'he') {
  return lang === 'en' ? PASSWORD_RULE_TEXT_EN : PASSWORD_RULE_TEXT;
}

export function passwordProblem(password: string, lang: SiteLang = 'he'): string {
  const en = lang === 'en';
  if (password.length < 6) return en ? 'The password must be at least 6 characters long.' : 'הסיסמה חייבת להכיל לפחות 6 תווים.';
  if (!/[A-Za-z]/.test(password)) return en ? 'The password must include at least one English letter.' : 'הסיסמה חייבת לכלול לפחות אות אחת באנגלית.';
  if (!/\d/.test(password)) return en ? 'The password must include at least one digit.' : 'הסיסמה חייבת לכלול לפחות ספרה אחת.';
  return '';
}
