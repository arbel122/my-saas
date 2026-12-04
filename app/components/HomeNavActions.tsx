'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/app/utils/supabase';
import { getAuthHeader } from '@/app/utils/auth-client';
import { accountTypeOf, isCustomer, isOwner, type AccountType } from '@/app/utils/account-type';
import { useUiT } from './SiteLangContext';

// כפתורי הניווט בדף הבית: משתמש שמחובר רואה כפתור לפי סוג החשבון שלו (לקוח, בעל עסק או שניהם), אורח רואה הרשמה והתחברות.
export default function HomeNavActions() {
  const t = useUiT();
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [isStaff, setIsStaff] = useState(false);
  const [type, setType] = useState<AccountType>('both');

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setLoggedIn(!!data.session);
      setType(accountTypeOf(data.session?.user));
      // מטפל בצוות של עסק רואה גם קישור ליומן שלו
      if (data.session) {
        try {
          const res = await fetch('/api/staff/me', { headers: { ...(await getAuthHeader()) } });
          const body = await res.json().catch(() => ({}));
          setIsStaff(res.ok && Array.isArray(body.memberships) && body.memberships.length > 0);
        } catch {
          // בלי הקישור הנוסף ממשיכים כרגיל
        }
      }
    });
  }, []);

  // עד שהבדיקה מסתיימת לא מציגים כלום, כדי שהכפתורים לא יקפצו
  if (loggedIn === null) return <div className="home-nav-actions" aria-hidden="true" style={{ height: 44 }} />;

  if (loggedIn) {
    return (
      <div className="home-nav-actions">
        <Link href="/account" className="home-nav-link home-nav-link--hide">
          {t('הגדרות חשבון', 'Account settings')}
        </Link>
        {isStaff && (
          <Link href="/staff" className="home-nav-link home-nav-link--hide">
            {t('היומן שלי כמטפל', 'My staff calendar')}
          </Link>
        )}
        {isCustomer(type) && (
          <Link
            href="/my-appointments"
            className={isOwner(type) ? 'home-nav-link' : 'home-btn'}
          >
            {t('התורים שלי', 'My appointments')}
          </Link>
        )}
        {isOwner(type) && (
          <Link
            href="/dashboard"
            className="home-btn"
          >
            {t('לדשבורד שלי', 'My dashboard')}
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="home-nav-actions">
      <Link
        href="/login?mode=signup"
        className="home-btn"
      >
        {t('הרשמה בחינם', 'Sign up free')}
      </Link>
      <Link
        href="/login"
        className="home-nav-link home-nav-link--hide"
      >
        {t('התחברות', 'Log in')}
      </Link>
    </div>
  );
}
