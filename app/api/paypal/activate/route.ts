import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/app/utils/supabase-admin';
import { getSubscription, isGenuineSubscription } from '@/app/utils/paypal';
import { setProStatus } from '@/app/utils/pro';
import { uiT } from '@/app/utils/ui-lang';

export async function POST(req: Request) {
  const t = await uiT();
  try {
    const accessToken = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!accessToken) {
      return NextResponse.json({ error: t('יש להתחבר כדי להמשיך', 'Please log in to continue') }, { status: 401 });
    }

    const { data: { user }, error: authError } = await getSupabaseAdmin().auth.getUser(accessToken);
    if (authError || !user) {
      return NextResponse.json({ error: t('יש להתחבר כדי להמשיך', 'Please log in to continue') }, { status: 401 });
    }

    const { subscriptionId } = (await req.json().catch(() => null)) ?? {};
    if (typeof subscriptionId !== 'string' || !subscriptionId) {
      return NextResponse.json({ error: t('חסר מזהה מנוי', 'Missing subscription ID') }, { status: 400 });
    }

    // אימות מול PayPal עצמו, לא סומכים על מה שהדפדפן אומר
    const subscription = await getSubscription(subscriptionId);

    if (!isGenuineSubscription(subscription) || subscription.custom_id !== user.id) {
      return NextResponse.json({ error: t('המנוי לא תואם למשתמש', 'The subscription does not match this user') }, { status: 403 });
    }

    if (subscription.status !== 'ACTIVE') {
      // PayPal עדיין מעבד את התשלום. ה-webhook יפעיל את המנוי ברגע שיאושר.
      return NextResponse.json({ pending: true }, { status: 202 });
    }

    await setProStatus(user.id, subscription.id, true);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('PayPal activate error:', err);
    return NextResponse.json({ error: t('שגיאה באימות התשלום', 'Could not verify the payment') }, { status: 500 });
  }
}
