import type { NextConfig } from "next";

// כותרות אבטחה לכל הדפים: מניעת הטמעת האתר בתוך אתר אחר (clickjacking), מניעת ניחוש סוג קבצים,
// חסימת תוספים ושליחת טפסים לאתרים זרים, HTTPS בלבד, והגבלת המידע שנשלח לאתרים אחרים.
// מדיניות CSP מלאה לסקריפטים לא נוספה כדי לא לשבור את PayPal ותמונות חיצוניות.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests",
  },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self)" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
