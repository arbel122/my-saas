import { Assistant } from 'next/font/google';

// גופן הגוף של דף הבית ודפי הכניסה. מוגדר פעם אחת כדי שייטען פעם אחת.
export const homeBodyFont = Assistant({ subsets: ['hebrew', 'latin'], weight: ['400', '600', '700'], variable: '--font-home-body' });
