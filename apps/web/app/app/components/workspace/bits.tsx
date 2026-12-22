import { Check, Info } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "~/lib/cn";

/** Shared class names of the workspace (tokens only, no colours of their own). */
export const ui = {
  /**
   * A tall glass panel that holds long text (the conversation, the documents). The usual
   * `glass-strong` thins out towards the bottom, where these panels stand on the flowers and
   * the colours bleed into the text; this one keeps the glass at the top, over the sky, and
   * firms up below (a second layer of the same token), so text reads cleanly in every light.
   */
  sheet:
    "glass glass-strong [background:linear-gradient(180deg,var(--glass-strong),var(--glass-strong)),linear-gradient(180deg,transparent_28%,var(--glass-strong)_78%)]!",
  /**
   * Something that waits for the person (an item to confirm, answers we assumed): a light field
   * with an amber edge. A wash of amber looked muddy brown over the night glass.
   */
  attention: "border border-warn/45 bg-[var(--field)]",
  /** A card inside a glass panel (a question group, a gate, a document block). */
  card: "rounded-[18px] border border-[var(--hairline)] bg-[var(--field)]",
  /** A quiet button next to the one coral action. */
  ghost:
    "inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[var(--hairline)] bg-[var(--field)] px-4 text-[15px] font-[600] tracking-[-0.01em] text-[var(--ink)] transition-colors hover:bg-[var(--glass-strong)] disabled:cursor-not-allowed disabled:opacity-50",
  /** The coral main action (once per screen). */
  coral:
    "btn-coral inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-[640] tracking-[-0.01em]",
  /** A small text button ("Why am I being asked this?"). */
  link: "inline-flex items-center gap-1.5 rounded-full text-[13px] font-[580] text-[var(--ink-soft)] transition-colors hover:text-[var(--ink)]",
  eyebrow: "text-[12px] font-[650] tracking-[0.06em] text-[var(--ink-faint)] uppercase",
} as const;

/** "Version 1 · 3fa9c21": what an approval names. */
export function VersionHash({
  version,
  hash,
  className,
}: {
  version: number;
  hash: string | null;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[13px] text-[var(--ink-soft)]", className)}>
      <span className="tabular font-[600]">Version {version}</span>
      <span aria-hidden="true">·</span>
      <span className="sr-only">hash</span>
      <code className="tabular rounded-md bg-[var(--hairline)] px-1.5 py-0.5 font-mono text-[12px] text-[var(--ink)]">
        {hash ?? "·······"}
      </code>
    </span>
  );
}

type Tone = "assumed" | "yours" | "ok" | "neutral" | "example";

const TONE: Record<Tone, string> = {
  assumed: "bg-warn/18 text-[var(--ink)]",
  yours: "bg-sky/16 text-[var(--ink)]",
  ok: "bg-ok/16 text-[var(--ink)]",
  neutral: "bg-[var(--hairline)] text-[var(--ink-soft)]",
  example: "bg-[var(--hairline)] text-[var(--ink-soft)]",
};
const DOT: Partial<Record<Tone, string>> = { assumed: "bg-warn", yours: "bg-sky", ok: "bg-ok" };

export function Chip({
  tone = "neutral",
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-[620] whitespace-nowrap",
        TONE[tone],
        className,
      )}
    >
      {tone === "ok" ? (
        <Check className="h-3 w-3 text-ok" strokeWidth={2.6} />
      ) : tone === "example" ? (
        <Info className="h-3 w-3" strokeWidth={2.2} />
      ) : (
        DOT[tone] && <span className={cn("h-1.5 w-1.5 rounded-full", DOT[tone])} />
      )}
      {children}
    </span>
  );
}

/** Mobigen is typing (or writing a document). */
export function TypingDots({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-3" role="status" aria-live="polite">
      <span className="flex h-8 items-center gap-1 rounded-full bg-[var(--field)] px-3" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--ink-soft)]"
            style={{ animationDelay: `${i * 140}ms`, animationDuration: "1s" }}
          />
        ))}
      </span>
      <span className="text-[15px] text-[var(--ink-soft)]">{label ?? "Mobigen is typing…"}</span>
    </div>
  );
}

/** A calm placeholder while a document is being written. */
export function DocSkeleton({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-6 p-6 sm:p-8" role="status" aria-live="polite">
      <div className="flex items-center gap-3 text-[15px] font-[600] text-[var(--ink-soft)]">
        <span className="h-2 w-2 animate-pulse rounded-full bg-sky" />
        {label}
      </div>
      {[0.55, 0.9, 0.75, 0.82, 0.6].map((w, i) => (
        <div key={i} className="flex flex-col gap-2.5">
          <div
            className="h-3.5 animate-pulse rounded-full bg-[var(--hairline)]"
            style={{ width: `${w * 40}%` }}
          />
          <div
            className="h-2.5 animate-pulse rounded-full bg-[var(--hairline)]"
            style={{ width: `${w * 100}%` }}
          />
          <div
            className="h-2.5 animate-pulse rounded-full bg-[var(--hairline)]"
            style={{ width: `${w * 80}%` }}
          />
        </div>
      ))}
    </div>
  );
}

/** A thin progress bar (coverage, checks done). */
export function Bar({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className="h-1.5 overflow-hidden rounded-full bg-[var(--hairline)]"
    >
      <div
        className="h-full rounded-full bg-ok transition-[width] duration-500 ease-[var(--ease-glide)]"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function formatClock(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** "23 Dec 2026, 14:02" in the visitor's own format. */
export function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}
