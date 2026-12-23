import { cn } from "~/lib/cn";
import { useStudio } from "~/session/session";

/** "Your app so far": every answer shows up here, in plain words. */
export function SoFar({ className }: { className?: string }) {
  const rows = useStudio((s) => s.soFar);
  const open = useStudio((s) => s.stillOpen);
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="so-far" className={cn("paper sheet px-5 pt-4 pb-5", className)}>
      <h2 id="so-far" className="t-lead">
        Your app so far
      </h2>
      <dl className="mt-3 space-y-3">
        {rows.map((r) => (
          <div key={r.id}>
            <dt className="t-small text-ink-faint">{r.label}</dt>
            <dd className="t-label">{Array.isArray(r.value) ? r.value.join(", ") : r.value}</dd>
          </div>
        ))}
        {open.length > 0 && (
          <div>
            <dt className="t-small text-ink-faint">Still open</dt>
            <dd className="t-body text-ink-soft">{open.join(", ")}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}
