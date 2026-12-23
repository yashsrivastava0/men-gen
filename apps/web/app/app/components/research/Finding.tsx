import { Tip } from "~/components/ui/Tip";
import { cn } from "~/lib/cn";
import type { Fact } from "~/session/types";
import type { NumberedChange } from "./board";
import { useEvidence } from "./evidence";
import { SiteLink, Strength } from "./Site";

/** The number of a suggestion, the same disc on both sides of the page. */
export const Disc = ({ n, lit, className }: { n: number; lit?: boolean; className?: string }) => (
  <span
    className={cn(
      "tabular inline-grid h-5 min-w-5 place-items-center rounded-full px-1 text-[11px] leading-none font-[680] transition-colors duration-200",
      lit ? "bg-tone text-on-tone" : "bg-tone-tint text-tone-ink shadow-[inset_0_0_0_1px_var(--tone-rim)]",
      className,
    )}
  >
    {n}
  </span>
);

/**
 * One finding: the short of it, one sentence, where it was read and how well it is supported. Numbers
 * lead to what it changes in the app; pointing at it picks that out on the left.
 */
export function Finding({
  fact: f,
  changes = [],
  readAt,
}: {
  fact: Fact;
  changes?: readonly NumberedChange[];
  readAt: number;
}) {
  const picked = useEvidence((s) => s.change !== null && changes.some((c) => c.id === s.change));
  const { pointFact, showChange } = useEvidence.getState();
  const linked = changes.length > 0;
  const checking = f.state === "checking";
  return (
    <li
      id={`fact-${f.id}`}
      data-picked={picked || undefined}
      onPointerEnter={linked ? (e) => e.pointerType === "mouse" && pointFact(f.id) : undefined}
      onPointerLeave={linked ? (e) => e.pointerType === "mouse" && pointFact(null) : undefined}
      className="finding"
    >
      <div className="min-w-0">
        <p
          data-line={`fact-${f.id}`}
          className={cn("t-body relative font-[600] text-pretty break-words", checking && "text-ink-soft")}
        >
          {f.label}
          {changes.map((c) => (
            <Tip key={c.id} text={`Behind: ${c.text}`}>
              <button
                type="button"
                aria-label={`Behind suggestion ${c.n}: ${c.text}`}
                onClick={() => showChange(c.id)}
                onFocus={() => pointFact(f.id)}
                onBlur={() => pointFact(null)}
                className="relative ml-2 rounded-full align-[1px] after:absolute after:-inset-1 max-md:after:-inset-3"
              >
                <Disc n={c.n} lit={picked} />
              </button>
            </Tip>
          ))}
        </p>
        {f.claim && f.claim !== f.label && (
          <p data-arrive="" className="t-small mt-0.5 text-[14px] text-pretty break-words text-ink-soft">
            {f.claim}
          </p>
        )}
      </div>
      <div data-arrive="" className="finding-source">
        <SiteLink fact={f} />
        {checking ? (
          <p className="t-small text-ink-faint">Being checked</p>
        ) : (
          <Strength evidence={f.evidence} published={f.published} readAt={readAt} />
        )}
      </div>
    </li>
  );
}
