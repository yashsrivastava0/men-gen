import { useId } from "react";
import { cn } from "~/lib/cn";

/** The folded white mark: one ribbon folded into an M, each fold a shade of white. */
export function LogoMark({ className, tile = true }: { className?: string; tile?: boolean }) {
  // unique per instance: the mark appears many times on one page (chat avatars)
  const uid = useId().replace(/:/g, "");
  const tileId = `mg-tile-${uid}`;
  const sheenId = `mg-sheen-${uid}`;
  return (
    <svg viewBox="0 0 32 32" className={cn("h-8 w-8 shrink-0", className)} role="img" aria-label="Mobigen">
      {tile && (
        <>
          <defs>
            <linearGradient id={tileId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#5aa2ee" />
              <stop offset="1" stopColor="#2a68c2" />
            </linearGradient>
            <linearGradient id={sheenId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity=".45" />
              <stop offset=".5" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" rx="9" fill={`url(#${tileId})`} />
          <rect width="32" height="32" rx="9" fill={`url(#${sheenId})`} />
        </>
      )}
      <g transform={tile ? "translate(5.2 6.4) scale(0.9)" : undefined}>
        <path d="M1.5 20.5V3.9L6.6 2.3v18.2z" fill="#fff" />
        <path d="M6.6 2.3 12 10.2v6.2L6.6 8.6z" fill="#fff" fillOpacity=".66" />
        <path d="M12 10.2 17.4 2.3v6.3L12 16.4z" fill="#fff" fillOpacity=".9" />
        <path d="M17.4 2.3l5.1 1.6v16.6h-5.1z" fill="#fff" fillOpacity=".78" />
      </g>
    </svg>
  );
}

export function Logo({ className, wordmark = true }: { className?: string; wordmark?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className="h-7 w-7" />
      {wordmark && <span className="text-[17px] font-[650] tracking-[-0.02em]">Mobigen</span>}
    </span>
  );
}
