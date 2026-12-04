-- השפה שבה הלקוח קבע את התור (באתר עם כפתור עברית/English).
-- לפיה נשלחים אליו המיילים: אישור, תזכורת וביטול. ריק = לפי השפה הראשית של האתר.
alter table public.appointments add column if not exists language text;
alter table public.appointments drop constraint if exists appointments_language_check;
alter table public.appointments add constraint appointments_language_check check (language is null or language in ('he', 'en'));
