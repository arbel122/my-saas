import { aiJson } from './ai';

// תרגום הטקסטים של אתר עסק לשפה השנייה בעזרת AI. משותף לעורך (בעל העסק) ולכפתור השפה באתר (גולשים).

function cleanJsonResponse(rawText: string) {
  let cleaned = rawText.trim();
  if (cleaned.startsWith('```json')) cleaned = cleaned.replace(/^```json/, '');
  if (cleaned.startsWith('```')) cleaned = cleaned.replace(/^```/, '');
  if (cleaned.endsWith('```')) cleaned = cleaned.replace(/```$/, '');
  return cleaned.trim();
}

// הטקסטים של אתר שמתרגמים כשמחליפים שפה. שמות השדות כמו בתוכן האתר.
const TOP_FIELDS = ['businessName', 'heroTitle', 'heroSubtitle', 'aboutText', 'location', 'contactText', 'bookingTitle', 'bookingText'] as const;
export type Translatable = {
  [K in (typeof TOP_FIELDS)[number]]?: string;
} & {
  services?: Array<{ name: string; description: string; price: string; duration: string }>;
  catalog?: Array<{ name: string; items: Array<{ name: string; description: string; price: string }> }>;
};

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

/* eslint-disable @typescript-eslint/no-explicit-any */
export function cleanTranslatable(input: unknown): Translatable {
  const src = (input && typeof input === 'object' ? input : {}) as Record<string, any>;
  const out: Translatable = {};
  for (const key of TOP_FIELDS) if (typeof src[key] === 'string' && src[key].trim()) out[key] = str(src[key], 1500);
  if (Array.isArray(src.services)) {
    out.services = src.services.slice(0, 30).map((s: any) => ({ name: str(s?.name, 80), description: str(s?.description, 400), price: str(s?.price, 40), duration: str(s?.duration, 40) }));
  }
  if (Array.isArray(src.catalog)) {
    out.catalog = src.catalog.slice(0, 10).map((c: any) => ({
      name: str(c?.name, 80),
      items: (Array.isArray(c?.items) ? c.items : []).slice(0, 30).map((i: any) => ({ name: str(i?.name, 80), description: str(i?.description, 300), price: str(i?.price, 40) })),
    }));
  }
  return out;
}

// לוקחים מהתרגום רק ערכים שמתאימים למבנה המקורי. מה שחסר נשאר כמו שהיה.
function mergeTranslation(original: Translatable, translated: unknown): Translatable {
  const t = (translated && typeof translated === 'object' ? translated : {}) as Record<string, any>;
  const pick = (value: unknown, fallback: string, max: number) => (typeof value === 'string' && (value.trim() || !fallback) ? value.replace(/"/g, "'").slice(0, max) : fallback);
  const out: Translatable = {};
  for (const key of TOP_FIELDS) if (original[key] !== undefined) out[key] = pick(t[key], original[key] as string, 1500);
  if (original.services) {
    out.services = original.services.map((s, i) => {
      const x = Array.isArray(t.services) ? t.services[i] ?? {} : {};
      return { name: pick(x.name, s.name, 80), description: pick(x.description, s.description, 400), price: pick(x.price, s.price, 40), duration: pick(x.duration, s.duration, 40) };
    });
  }
  if (original.catalog) {
    out.catalog = original.catalog.map((c, ci) => {
      const xc = Array.isArray(t.catalog) ? t.catalog[ci] ?? {} : {};
      return {
        name: pick(xc.name, c.name, 80),
        items: c.items.map((item, ii) => {
          const xi = Array.isArray(xc.items) ? xc.items[ii] ?? {} : {};
          return { name: pick(xi.name, item.name, 80), description: pick(xi.description, item.description, 300), price: pick(xi.price, item.price, 40) };
        }),
      };
    });
  }
  return out;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export class TranslateError extends Error {
  constructor(public code: 'too_long' | 'failed') {
    super(code);
  }
}

/** מתרגם את הטקסטים (אחרי cleanTranslatable) לשפת היעד. זורק TranslateError אם אי אפשר. */
export async function translateTexts(texts: Translatable, to: 'he' | 'en'): Promise<Translatable> {
  const sourceJson = JSON.stringify(texts);
  if (sourceJson.length > 20000) throw new TranslateError('too_long');
  const target = to === 'en' ? 'English' : 'Hebrew';
  const prompt = `Translate the text values of this small-business website JSON into natural, simple ${target}, as the business owner would say it.
Rules: keep exactly the same JSON structure, keys and array lengths. Translate only the values. Keep numbers, prices and currency symbols (like ₪) as they are. A business name that is a brand name may stay as it is, or be written in ${target} letters. Durations like "60 דקות" become "60 minutes" (or the reverse). Empty strings stay empty. Do not add or invent anything. Do not use double quotes inside the texts.
Return only the JSON.

${sourceJson}`;
  const raw = await aiJson(prompt, { maxTokens: 4000, temperature: 0.2 });
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleanJsonResponse(raw));
  } catch {
    throw new TranslateError('failed');
  }
  return mergeTranslation(texts, parsed);
}
