import { useId } from 'react';

/** Mobigen's folded M on its sky tile, as on the website (apps/web/app, components/brand/Logo.tsx). */
export function LogoMark({ className = 'h-7 w-7' }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  const fold = `mg-fold-${uid}`;
  const sky = `mg-sky-${uid}`;
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="Mobigen">
      <defs>
        <linearGradient id={fold} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#b7daed" />
          <stop offset=".52" stopColor="#fff" />
          <stop offset="1" stopColor="#e5efff" />
        </linearGradient>
        <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#2f78c8" />
          <stop offset="1" stopColor="#0d4776" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${sky})`} />
      <g transform="translate(6 15)">
        <path fill={`url(#${fold})`} d="M11 2q2-2 5.6.2L49 23l-.8 5.6q-.8 6.4-6.6 3.9L8.5 11Z" />
        <path fill="#fff" d="M2 26 9 5q2-6 7-3l10 7L8 28C4 33 0 31 2 26ZM25 10 39 2Q44-1 48 4l2 2-1 20z" />
        <path fill={`url(#${fold})`} d="m17 17 8.6-7.5 14-7Q43 0 47.3 3L50 6 32 24Z" />
        <path fill="#fff" d="M9 5q2-6 7-3l9.7 7.5L42 22l5.8 4Q51 35 42 32L16.8 16.6 8 28Q3 33 2 28Z" />
      </g>
    </svg>
  );
}
