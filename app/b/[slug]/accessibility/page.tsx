import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import AccessibilityStatement from '@/app/components/AccessibilityStatement';
import { getPublishedSiteBySlug } from '@/app/utils/public-site';
import { dirOf, siteLangOf, tr } from '@/app/utils/site-lang';

type Props = { params: Promise<{ slug: string }> };

const text = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// הצהרת הנגישות של אתר עסק: ההתאמות של הפלטפורמה, ופרטי הקשר והנגישות הפיזית של העסק עצמו.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const site = await getPublishedSiteBySlug(slug);
  if (!site) return { title: 'Opnyx', robots: { index: false } };
  const lang = siteLangOf(site.content);
  const name = text(site.content.businessName, 120);
  return { title: tr(lang, `הצהרת נגישות | ${name}`, `Accessibility statement | ${name}`), robots: { index: false } };
}

export default async function SiteAccessibilityPage({ params }: Props) {
  const { slug } = await params;
  const site = await getPublishedSiteBySlug(slug);
  if (!site) notFound();
  const c = site.content;
  const lang = siteLangOf(c);
  const name = text(c.businessName, 120) || tr(lang, 'העסק', 'The business');

  return (
    <div className="min-h-screen bg-slate-50 py-16 px-6" dir={dirOf(lang)} lang={lang}>
      <div className="max-w-3xl mx-auto">
        <div className="mb-4 text-sm font-bold">
          <Link href={`/b/${encodeURIComponent(text(c.slug, 100))}`} className="text-slate-600 hover:text-slate-900">
            {tr(lang, `חזרה לאתר של ${name}`, `Back to ${name}`)}
          </Link>
        </div>
        <div className="bg-white p-8 md:p-12 rounded-3xl shadow-sm border border-slate-200">
          <AccessibilityStatement
            lang={lang}
            businessName={name}
            phone={text(c.contactPhone, 30) || undefined}
            address={text(c.location) || undefined}
            physical={text(c.accessibilityNote, 600) || undefined}
          />
        </div>
      </div>
    </div>
  );
}
