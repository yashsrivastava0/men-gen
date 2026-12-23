import { ArrowUpRight, FileText } from "lucide-react";
import { cn } from "~/lib/cn";
import type { Evidence, Fact } from "~/session/types";
import { EVIDENCE_LABEL } from "~/session/wording";
import { lookOf, oldYear, STRENGTH, siteName } from "./board";

const LOOKS = ["bg-tone-tint text-tone-ink", "bg-sunk text-ink-soft", "bg-tone-wash text-ink"] as const;

/** A small mark made from a site's name. We never load icons from other sites: they would see the visit. */
export function SiteMark({ site, className }: { site: string | undefined; className?: string }) {
  const name = siteName(site);
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid h-5 w-5 shrink-0 place-items-center rounded-[6px] text-[11px] leading-none font-[700] uppercase shadow-[inset_0_0_0_1px_var(--paper-line)]",
        name ? LOOKS[lookOf(name, LOOKS.length)] : "bg-sunk text-ink-faint",
        className,
      )}
    >
      {name ? [...name][0] : <FileText className="h-[60%] w-[60%]" />}
    </span>
  );
}

/** Where a finding was read, as a link to the page itself when we have it. */
export function SiteLink({ fact: f }: { fact: Fact }) {
  if (!f.site) return null;
  const words = (
    <>
      <SiteMark site={f.site} />
      <span className="min-w-0 truncate">{siteName(f.site) ?? f.site}</span>
    </>
  );
  if (!f.url || !/^https?:\/\//i.test(f.url))
    return <span className="t-small flex min-w-0 items-center gap-2 text-ink-soft">{words}</span>;
  return (
    <a
      href={f.url}
      target="_blank"
      rel="noopener noreferrer"
      className="t-small group/site flex min-h-6 min-w-0 items-center gap-2 rounded-[8px] font-[560] text-ink-soft hover:text-ink max-md:min-h-11"
    >
      {words}
      <ArrowUpRight
        aria-hidden="true"
        className="-ml-1 h-3.5 w-3.5 shrink-0 text-ink-faint transition-transform duration-200 group-hover/site:translate-x-px group-hover/site:-translate-y-px"
      />
      <span className="sr-only">, opens in a new tab</span>
    </a>
  );
}

/** How well a finding is supported: bars to see it at once, words to know why. Old pages say their year. */
export function Strength({ evidence, published, readAt }: StrengthProps) {
  const year = oldYear(published, readAt);
  return (
    <p className="t-small flex items-center gap-2 whitespace-nowrap text-ink-faint">
      <span aria-hidden="true" className="flex h-3.5 w-5 shrink-0 items-end justify-center gap-[2px]">
        {[1, 2, 3].map((bar) => (
          <span
            key={bar}
            style={{ height: `${1 + bar * 4}px` }}
            className={cn("w-1 rounded-[1px]", bar <= STRENGTH[evidence] ? "bg-tone" : "bg-line-strong")}
          />
        ))}
      </span>
      <span>
        {EVIDENCE_LABEL[evidence]}
        {year && (
          <>
            , <span className="tabular font-[600] text-warn-ink">{year}</span>
          </>
        )}
      </span>
    </p>
  );
}
interface StrengthProps {
  evidence: Evidence;
  published?: string | undefined;
  /** When the research read the page. */
  readAt: number;
}
