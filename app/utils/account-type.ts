// סוג החשבון: לקוח, בעל עסק, או שניהם. נשמר ב-user_metadata של Supabase (account_type).
// זה משפיע רק על מה שמוצג למשתמש ולאן הוא מגיע אחרי ההתחברות. ההרשאות עצמן נקבעות בשרת, בלי קשר לשדה הזה.
// חשבונות שנוצרו לפני שהשדה הוסף נחשבים "גם וגם", כדי שלא יאבדו גישה למה שהיה להם.
export type AccountType = 'customer' | 'owner' | 'both';

export const ACCOUNT_TYPE_OPTIONS: Array<{ id: AccountType; title: string; text: string; titleEn: string; textEn: string }> = [
  { id: 'customer', title: 'לקוח', text: 'אני רוצה לקבוע תורים אצל עסקים.', titleEn: 'Customer', textEn: 'I want to book appointments with businesses.' },
  { id: 'owner', title: 'בעל עסק', text: 'אני רוצה ליצור אתר לעסק שלי ולנהל את התורים.', titleEn: 'Business owner', textEn: 'I want to create a website for my business and manage bookings.' },
  { id: 'both', title: 'גם וגם', text: 'אני גם קובע תורים אצל עסקים, וגם מנהל עסק משלי.', titleEn: 'Both', textEn: 'I book with businesses, and I also run my own business.' },
];

export function parseAccountType(value: unknown): AccountType | null {
  return value === 'customer' || value === 'owner' || value === 'both' ? value : null;
}

// מקבל משתמש של Supabase (או חלק ממנו) ומחזיר את סוג החשבון שלו
export function accountTypeOf(user: { user_metadata?: Record<string, unknown> | null } | null | undefined): AccountType {
  return parseAccountType(user?.user_metadata?.account_type) ?? 'both';
}

export const isOwner = (type: AccountType) => type !== 'customer';
export const isCustomer = (type: AccountType) => type !== 'owner';

// הדף הראשי של כל סוג אחרי התחברות
export function homeFor(type: AccountType) {
  return type === 'customer' ? '/my-appointments' : '/dashboard';
}
