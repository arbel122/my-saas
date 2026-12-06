// תמונת פתיחה בגודל שמתאים למסך: תמונות מ-Unsplash אפשר לבקש בכל גודל וחיתוך (השרת שלהם חותך ומקטין).
// ככה בטלפון מקבלים תמונה עומדת וחדה, במקום תמונה שוכבת קטנה שנמתחת פי 3 ונחתכת לפס צר.
// תמונות אחרות (שהעסק העלה, או Pollinations שמייצר תמונה חדשה לכל גודל) נשארות כמו שהן.
export function sizedImage(url: string, width: number, height?: number): string {
  try {
    const u = new URL(url);
    if (u.hostname !== 'images.unsplash.com') return url;
    u.searchParams.set('w', String(width));
    if (height) {
      u.searchParams.set('h', String(height));
      u.searchParams.set('fit', 'crop');
      u.searchParams.set('crop', 'entropy'); // החיתוך שומר את החלק המעניין בתמונה
    } else {
      u.searchParams.delete('h');
      u.searchParams.set('fit', 'max');
    }
    u.searchParams.set('q', '75');
    u.searchParams.set('auto', 'format');
    return u.toString();
  } catch {
    return url;
  }
}
