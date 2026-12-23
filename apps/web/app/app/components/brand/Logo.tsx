import { useId } from "react";
import { cn } from "~/lib/cn";

/**
 * Mobigen's folded M, exactly as in ChatGPT's V3 (Source/work/shell.html, symbol "logo"): white
 * ribbons with two folds in a cool white-to-sky gradient. `tile` sets it on a sky-blue rounded
 * square (the favicon and other places with no photograph behind).
 */
export function LogoMark({ className, tile = false }: { className?: string; tile?: boolean }) {
  // unique per instance: the mark appears many times on one page (chat avatars)
  const uid = useId().replace(/:/g, "");
  const fold = `mg-fold-${uid}`;
  const sky = `mg-sky-${uid}`;
  const mark = (
    <>
      <path fill={`url(#${fold})`} d="M11 2q2-2 5.6.2L49 23l-.8 5.6q-.8 6.4-6.6 3.9L8.5 11Z" />
      <path fill="#fff" d="M2 26 9 5q2-6 7-3l10 7L8 28C4 33 0 31 2 26ZM25 10 39 2Q44-1 48 4l2 2-1 20z" />
      <path fill={`url(#${fold})`} d="m17 17 8.6-7.5 14-7Q43 0 47.3 3L50 6 32 24Z" />
      <path fill="#fff" d="M9 5q2-6 7-3l9.7 7.5L42 22l5.8 4Q51 35 42 32L16.8 16.6 8 28Q3 33 2 28Z" />
    </>
  );
  return (
    <svg
      viewBox={tile ? "0 0 64 64" : "0 0 52 34"}
      className={cn("shrink-0", tile ? "h-8 w-8" : "h-[27px] w-[32px]", className)}
      role="img"
      aria-label="Mobigen"
    >
      <defs>
        <linearGradient id={fold} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#b7daed" />
          <stop offset=".52" stopColor="#fff" />
          <stop offset="1" stopColor="#e5efff" />
        </linearGradient>
        {tile && (
          <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#2f78c8" />
            <stop offset="1" stopColor="#0d4776" />
          </linearGradient>
        )}
      </defs>
      {tile ? (
        <>
          <rect width="64" height="64" rx="16" fill={`url(#${sky})`} />
          <g transform="translate(6 15)">{mark}</g>
        </>
      ) : (
        mark
      )}
    </svg>
  );
}

/** The mark and the word, as V3's menu shows them. Size them with the `brand` CSS of the caller. */
export function Logo({ className, wordmark = true }: { className?: string; wordmark?: boolean }) {
  return (
    <span className={cn("brand-lockup inline-flex items-center", className)}>
      <LogoMark className="brand-mark" />
      {wordmark && <span className="brand-word">Mobigen</span>}
    </span>
  );
}
