import { FileText, LayoutList, Search, Smartphone } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import { cn } from "~/lib/cn";
import type { View } from "./ChatThread";

const TABS: { view: View; label: string; icon: typeof FileText; later: string }[] = [
  { view: "preview", label: "Preview", icon: Smartphone, later: "" },
  { view: "brief", label: "Brief", icon: FileText, later: "Ready after the questions" },
  { view: "research", label: "Research", icon: Search, later: "Starts after you approve the Brief" },
  { view: "plan", label: "Plan", icon: LayoutList, later: "Ready after research" },
];

/**
 * The right side of the workspace: Preview / Brief / Research / Plan, enabled as each becomes
 * available (like Lovable's Preview / Code switch). The phone stands on the meadow; documents
 * sit on a glass sheet that scrolls on its own.
 */
export function PreviewPane({
  view,
  available,
  onView,
  children,
  className,
}: {
  view: View;
  available: Record<View, boolean>;
  onView: (view: View) => void;
  children: ReactNode;
  className?: string;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  // a new tab starts at its top
  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll back when the view changes
  useEffect(() => {
    // scrollTo returns a Promise in current browsers; never hand it back to React as a cleanup
    void scrollRef.current?.scrollTo({ top: 0 });
  }, [view]);

  return (
    <section aria-label="Preview and documents" className={cn("flex min-h-0 flex-col gap-3", className)}>
      <div className="flex justify-center">
        <div role="tablist" aria-label="What to show" className="glass flex gap-1 rounded-full p-1">
          {TABS.map((t) => {
            const on = t.view === view;
            const ok = available[t.view];
            return (
              <button
                key={t.view}
                type="button"
                role="tab"
                id={`tab-${t.view}`}
                aria-selected={on}
                aria-controls="workspace-view"
                disabled={!ok}
                title={ok ? undefined : t.later}
                onClick={() => onView(t.view)}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13.5px] font-[620] transition-colors sm:px-4",
                  on
                    ? "bg-[var(--glass-strong)] text-[var(--ink)] shadow-sm"
                    : "text-[var(--glass-text)]/80 hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent",
                )}
              >
                <t.icon className="h-4 w-4" strokeWidth={2} />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>
      <div
        id="workspace-view"
        role="tabpanel"
        aria-labelledby={`tab-${view}`}
        className={cn(
          "min-h-0 flex-1",
          view === "preview" ? "" : "glass glass-strong overflow-hidden rounded-[22px] [&>div]:h-full",
        )}
      >
        <div
          ref={scrollRef}
          // a document scrolls on its own: keyboard users can focus it and scroll with the arrows
          tabIndex={view === "preview" ? undefined : 0}
          className={cn(
            "h-full rounded-[22px] focus-visible:outline-offset-[-3px]",
            view !== "preview" && "overflow-y-auto overscroll-contain",
          )}
        >
          {children}
        </div>
      </div>
    </section>
  );
}
