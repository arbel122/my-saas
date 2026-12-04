import { NextResponse } from 'next/server';
import { isRateLimited } from '@/app/utils/rate-limit';
import { getUserFromRequest } from '@/app/utils/auth';
import { aiJson } from '@/app/utils/ai';
import { uiT } from '@/app/utils/ui-lang';

const FALLBACK_QUESTIONS = {
  he: [
    'אילו מוצרים, דגמים או מותגים אתם מוכרים בקטגוריה הזו?',
    'מה המחיר של כל מוצר, או טווח המחירים?',
    'מה מיוחד אצלכם (אחריות, משלוח, מבצעים, זמינות במלאי)?',
  ],
  en: [
    'Which products, models or brands do you sell in this category?',
    'What is the price of each product, or the price range?',
    'What is special about you (warranty, delivery, deals, stock)?',
  ],
};

function cleanJson(raw: string) {
  let cleaned = raw.trim();
  if (cleaned.startsWith('```json')) cleaned = cleaned.replace(/^```json/, '');
  if (cleaned.startsWith('```')) cleaned = cleaned.replace(/^```/, '');
  if (cleaned.endsWith('```')) cleaned = cleaned.replace(/```$/, '');
  return cleaned.trim();
}

// המודל לפעמים מחזיר JSON שבור. מנסים פעם אחת נוספת לפני שמוותרים.
async function askAi(prompt: string): Promise<unknown> {
  try {
    return await askAiOnce(prompt);
  } catch (firstError) {
    console.warn('Catalog AI attempt failed, retrying:', firstError);
    return askAiOnce(prompt);
  }
}

async function askAiOnce(prompt: string): Promise<unknown> {
  return JSON.parse(cleanJson(await aiJson(prompt, { maxTokens: 2500, temperature: 0.4 })));
}

const FALLBACK_SERVICE_QUESTIONS = {
  he: [
    'מה כלול בשירות הזה, ומה הלקוח מקבל?',
    'כמה זמן לוקח השירות, ומה המחיר?',
    'למי השירות מתאים, ויש משהו שחשוב שהלקוח ידע לפני כן?',
  ],
  en: [
    'What is included in this service, and what does the customer get?',
    'How long does the service take, and what does it cost?',
    'Who is the service for, and is there anything the customer should know beforehand?',
  ],
};

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

// שני שלבים: שאלות מותאמות לקטגוריה, ואז יצירת רשימת מוצרים מהתשובות של בעל העסק.
export async function POST(req: Request) {
  const t = await uiT();
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ error: t('יש להתחבר כדי להשתמש בעורך.', 'Please log in to use the editor.'), needsLogin: true }, { status: 401 });
    }
    if (await isRateLimited(`catalog:${user.id}`, 20, 60 * 60 * 1000)) {
      return NextResponse.json({ error: t('יותר מדי בקשות. נסו שוב מאוחר יותר.', 'Too many requests. Please try again later.') }, { status: 429 });
    }

    const body = await req.json().catch(() => null);
    const action = body?.action;
    const category = text(body?.category, 60);
    const businessName = text(body?.businessName, 80);
    const industry = text(body?.industry, 120);

    if (!category) {
      return NextResponse.json({ error: t('נא לכתוב שם לקטגוריה.', 'Please write a name for the category.') }, { status: 400 });
    }

    const context = `העסק: ${businessName || 'לא צוין'}${industry ? ` (${industry})` : ''}. הקטגוריה: ${category}.`;

    // אשף הוספת שירות: שאלות מותאמות לשירות, ואז יצירת שירות אחד מהתשובות (בלי להמציא מחיר)
    if (action === 'service_questions') {
      const serviceContext = `העסק: ${businessName || 'לא צוין'}${industry ? ` (${industry})` : ''}. השירות: ${category}.`;
      try {
        const result = (await askAi(`
אתה עוזר לבעל עסק להוסיף שירות חדש לאתר שלו.
${serviceContext}
כתוב 3 עד 4 שאלות קצרות וממוקדות בעברית לבעל העסק, כדי לכתוב תיאור מדויק של השירות הספציפי הזה (מה כלול, משך, מחיר, למי מתאים, הכנה נדרשת, וכדומה). השאלות חייבות להתאים לשירות.
אל תשתמש במרכאות כפולות בתוך הטקסט.
החזר אך ורק JSON בצורה: {"questions": ["שאלה 1", "שאלה 2"]}
`)) as { questions?: unknown };
        const questions = Array.isArray(result.questions) ? result.questions.map((q) => text(q, 200)).filter(Boolean).slice(0, 4) : [];
        return NextResponse.json({ questions: questions.length >= 2 ? questions : FALLBACK_SERVICE_QUESTIONS[t.lang] });
      } catch (err) {
        console.error('Service questions failed, using fallback questions:', err);
        return NextResponse.json({ questions: FALLBACK_SERVICE_QUESTIONS[t.lang] });
      }
    }

    if (action === 'service_generate') {
      const rawAnswers: unknown[] = Array.isArray(body?.answers) ? body.answers.slice(0, 6) : [];
      const answers = rawAnswers
        .map((a) => {
          const item = a as { question?: unknown; answer?: unknown };
          return { question: text(item?.question, 200), answer: text(item?.answer, 1500) };
        })
        .filter((a) => a.answer);
      if (answers.length === 0) {
        return NextResponse.json({ error: t('נא לענות על שאלה אחת לפחות.', 'Please answer at least one question.') }, { status: 400 });
      }
      const qa = answers.map((a) => `שאלה: ${a.question}\nתשובה: ${a.answer}`).join('\n\n');
      const result = (await askAi(`
אתה עוזר לבעל עסק לכתוב שירות לאתר שלו.
העסק: ${businessName || 'לא צוין'}${industry ? ` (${industry})` : ''}. שם השירות: ${category}.

התשובות של בעל העסק:
${qa}

כתוב את השירות לפי המידע שנמסר בלבד.
כללים חשובים:
- אל תמציא מחיר, משך או פרטים שלא נמסרו. אם מחיר לא צוין, השאר את שדה המחיר ריק.
- תיאור שיווקי קצר וברור (עד 220 תווים), בלי עובדות שלא נמסרו.
- משך: מספר דקות בפורמט כמו 45 דקות. אם לא צוין, כתוב 60 דקות.
- אל תשתמש במרכאות כפולות בתוך הטקסט.
החזר אך ורק JSON בצורה: {"name": "שם השירות", "description": "תיאור", "price": "מחיר או ריק", "duration": "45 דקות"}
`)) as { name?: unknown; description?: unknown; price?: unknown; duration?: unknown };

      const duration = text(result.duration, 30);
      return NextResponse.json({
        service: {
          name: text(result.name, 80) || category,
          description: text(result.description, 260),
          price: text(result.price, 30),
          duration: /\d/.test(duration) ? duration : '60 דקות',
        },
      });
    }

    if (action === 'questions') {
      try {
        const result = (await askAi(`
אתה עוזר לבעל עסק להוסיף קטגוריית מוצרים לאתר שלו.
${context}
כתוב 3 עד 4 שאלות קצרות וממוקדות בעברית לבעל העסק, כדי לדעת בדיוק אילו מוצרים הוא מוכר בקטגוריה הזו (למשל מותגים, דגמים, גדלים, מחירים, אחריות). השאלות חייבות להתאים לקטגוריה הספציפית.
אל תשתמש במרכאות כפולות בתוך הטקסט.
החזר אך ורק JSON בצורה: {"questions": ["שאלה 1", "שאלה 2"]}
`)) as { questions?: unknown };

        const questions = Array.isArray(result.questions)
          ? result.questions.map((q) => text(q, 200)).filter(Boolean).slice(0, 4)
          : [];
        return NextResponse.json({ questions: questions.length >= 2 ? questions : FALLBACK_QUESTIONS[t.lang] });
      } catch (err) {
        console.error('Catalog questions failed, using fallback questions:', err);
        return NextResponse.json({ questions: FALLBACK_QUESTIONS[t.lang] });
      }
    }

    if (action === 'generate') {
      const rawAnswers: unknown[] = Array.isArray(body?.answers) ? body.answers.slice(0, 6) : [];
      const answers = rawAnswers
        .map((a) => {
          const item = a as { question?: unknown; answer?: unknown };
          return { question: text(item?.question, 200), answer: text(item?.answer, 1500) };
        })
        .filter((a) => a.answer);

      if (answers.length === 0) {
        return NextResponse.json({ error: t('נא לענות על שאלה אחת לפחות.', 'Please answer at least one question.') }, { status: 400 });
      }

      const qa = answers.map((a) => `שאלה: ${a.question}\nתשובה: ${a.answer}`).join('\n\n');
      const result = (await askAi(`
אתה עוזר לבעל עסק לבנות רשימת מוצרים לאתר שלו.
${context}

התשובות של בעל העסק:
${qa}

צור רשימת מוצרים לקטגוריה לפי המידע שנמסר בלבד.
כללים חשובים:
- אל תמציא מוצרים, מותגים, דגמים או מחירים שלא הוזכרו. אם מחיר לא צוין, השאר את שדה המחיר ריק.
- נסח לכל מוצר תיאור קצר ושיווקי (עד 140 תווים) בלי להוסיף עובדות שלא נמסרו.
- עד 12 מוצרים. אם נמסרה רשימה, כל פריט ברשימה הוא מוצר נפרד.
- אל תשתמש במרכאות כפולות בתוך הטקסט.
החזר אך ורק JSON בצורה: {"items": [{"name": "שם המוצר", "description": "תיאור", "price": "מחיר או ריק"}]}
`)) as { items?: unknown };

      const items = (Array.isArray(result.items) ? result.items : [])
        .map((i) => {
          const item = i as { name?: unknown; description?: unknown; price?: unknown };
          return { name: text(item?.name, 80), description: text(item?.description, 200), price: text(item?.price, 30) };
        })
        .filter((i) => i.name)
        .slice(0, 12);

      if (items.length === 0) {
        return NextResponse.json({ error: t('לא הצלחנו ליצור מוצרים מהתשובות. נסו לפרט יותר.', 'We could not create products from the answers. Try giving more detail.') }, { status: 422 });
      }
      return NextResponse.json({ items });
    }

    return NextResponse.json({ error: t('בקשה לא תקינה', 'Invalid request') }, { status: 400 });
  } catch (err) {
    console.error('Catalog error:', err);
    return NextResponse.json({ error: t('שגיאה ביצירת הקטגוריה. נסו שוב.', 'Could not create the category. Please try again.') }, { status: 500 });
  }
}
