import { useId } from 'react';

// הלוגו של Opnyx: "op" לבן, "nyx" בגרדיאנט ירוק מלמעלה למטה, וניצנוץ זהב זוהר מעל ה-x.
// tone="dark" לרקע כהה (ברירת המחדל), tone="light" לרקע בהיר: אותו עיצוב בגוונים כהים יותר, כדי שייקרא טוב.
export default function Logo({ size = 28, tone = 'dark' }: { size?: number; tone?: 'dark' | 'light' }) {
  const id = useId().replace(/:/g, '');
  const onDark = tone === 'dark';
  const op = onDark ? '#f3f7f4' : '#0c2618';
  const nyx = onDark ? 'linear-gradient(180deg, #a9dcb6 0%, #5fae7f 55%, #3a8f60 100%)' : 'linear-gradient(180deg, #3f9a68 0%, #237a4c 55%, #17603a 100%)';
  return (
    <span
      dir="ltr"
      role="img"
      aria-label="Opnyx"
      className="relative inline-flex items-baseline leading-none select-none"
      style={{ fontFamily: 'var(--font-logo), var(--font-inter), sans-serif', fontWeight: 800, fontSize: size, letterSpacing: '-0.02em', paddingInlineEnd: size * 0.12 }}
    >
      <span style={{ color: op }}>op</span>
      <span style={{ backgroundImage: nyx, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', paddingBottom: size * 0.08 }}>nyx</span>
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="absolute"
        style={{
          width: size * 0.46,
          height: size * 0.46,
          top: -size * 0.3,
          right: -size * 0.2,
          filter: onDark ? `drop-shadow(0 0 ${size * 0.12}px rgba(240, 210, 140, 0.55))` : undefined,
        }}
      >
        <defs>
          <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={onDark ? '#f6e4b8' : '#e2bf72'} />
            <stop offset="1" stopColor={onDark ? '#d2ad68' : '#b88a35'} />
          </linearGradient>
        </defs>
        <path fill={`url(#spark-${id})`} d="M12 0c.6 6.2 5.8 11.4 12 12-6.2.6-11.4 5.8-12 12-.6-6.2-5.8-11.4-12-12C6.2 11.4 11.4 6.2 12 0z" />
      </svg>
    </span>
  );
}
