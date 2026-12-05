"use client";

import { useEffect, useState } from "react";
import { PayPalScriptProvider, PayPalButtons } from "@paypal/react-paypal-js";
import { useRouter } from "next/navigation";
import { supabase } from "../utils/supabase";
import "../ui.css";
import { homeBodyFont } from '../fonts';
import { useUiT } from "../components/SiteLangContext";

export default function CheckoutPage() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const t = useUiT();

  const price = "29.00";

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) {
        router.push("/login?next=/checkout");
        return;
      }
      setUserId(user.id);
    });
  }, [router]);

  const activateOnServer = async (subscriptionId: string) => {
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch("/api/paypal/activate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session?.access_token}`,
      },
      body: JSON.stringify({ subscriptionId }),
    });

    if (res.status === 202) {
      setMessage(t("התשלום התקבל ומעובד. המנוי יופעל תוך דקות ספורות.", "Payment received and being processed. Your plan will be active within a few minutes."));
      setTimeout(() => router.push("/dashboard"), 3000);
      return;
    }

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setMessage(data.error || t("שגיאה באימות התשלום. אם חויבת, פנה אלינו.", "We could not verify the payment. If you were charged, contact us."));
      return;
    }

    router.push("/dashboard?status=success");
  };

  return (
    <div dir={t.dir} lang={t.lang} className={`ui green pay ${homeBodyFont.variable}`}>
      <div className="pay-card">
        <h1>{t("האתר שלך מוכן", "Your site is ready")}</h1>
        <p className="pay-lead">{t("כדי להעלות את האתר לאוויר ולפתוח אותו ללקוחות, יש להצטרף למסלול Pro.", "To put your site live and open it to customers, join the Pro plan.")}</p>

        <div className="pay-total">
          <span>{t("חיוב חודשי", "Monthly charge")}</span>
          <strong>₪{price}</strong>
          <span>{t("ניתן לבטל בכל עת דרך חשבון PayPal", "You can cancel any time through your PayPal account")}</span>
        </div>

        {message && (
          <div role="status" className="ui-alert ui-alert--good">{message}</div>
        )}

        {userId && (
          <PayPalScriptProvider
            options={{
              clientId: process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID as string,
              currency: "ILS",
              intent: "subscription",
              vault: true,
            }}
          >
            <PayPalButtons
              style={{ layout: "vertical", shape: "rect", label: "subscribe" }}
              createSubscription={(data, actions) =>
                actions.subscription.create({
                  plan_id: process.env.NEXT_PUBLIC_PAYPAL_PLAN_ID as string,
                  custom_id: userId,
                })
              }
              onApprove={async (data) => {
                if (data.subscriptionID) await activateOnServer(data.subscriptionID);
              }}
              onError={() => setMessage(t("אירעה שגיאה בתשלום. נסה שוב.", "The payment failed. Try again."))}
            />
          </PayPalScriptProvider>
        )}

        <div className="pay-back">
          <button type="button" onClick={() => router.back()} className="ui-link">
            {t("חזור לעריכת האתר", "Back to editing the site")}
          </button>
        </div>
      </div>
    </div>
  );
}
