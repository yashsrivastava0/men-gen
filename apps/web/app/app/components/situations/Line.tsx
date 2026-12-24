import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "~/lib/cn";

/**
 * The one look of a message in a project's column: what happened, what is safe, what to do next, and at
 * most one thing to press. It always stands right above the place where the person goes on.
 */
export function Line({
  icon: Icon,
  tone = "warn",
  title,
  text,
  action,
  loud,
}: {
  icon: LucideIcon;
  tone?: "warn" | "bad" | "quiet";
  title: string;
  text: ReactNode;
  action?: ReactNode;
  /** Said at once by a screen reader: something the person has to act on. */
  loud?: boolean;
}) {
  return (
    <div
      role={loud ? "alert" : "status"}
      className="flex shrink-0 items-start gap-3 border-t border-line px-5 py-3.5 first:border-t-0"
    >
      <Icon
        aria-hidden="true"
        className={cn(
          "mt-px h-5 w-5 shrink-0",
          tone === "warn" ? "text-warn-ink" : tone === "bad" ? "text-bad-ink" : "text-ink-faint",
        )}
      />
      <div className="min-w-0 flex-1">
        <p className="t-label text-pretty">{title}</p>
        <p className="t-small mt-0.5 text-pretty text-ink-soft">{text}</p>
        {action && <div className="mt-2.5 flex flex-wrap gap-2">{action}</div>}
      </div>
    </div>
  );
}
