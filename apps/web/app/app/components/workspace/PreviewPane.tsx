import { FileText, LayoutList, Search, Smartphone } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";
import { PlatformSwitch } from "~/components/composer/PlatformSwitch";
import { cn } from "~/lib/cn";
import { ui } from "./bits";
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
 * sit on a glass sheet that scrolls on its own. A new view arrives as a panel rising into place
 * while the old one fades, and the tab highlight slides to it.
 */
export function PreviewPane({
  view,
  available,
  onView,
  children,
  contentKey,
  className,
}: {
  view: View;
  available: Record<View, boolean>;
  onView: (view: View) => void;
  children: ReactNode;
  /** Changes when the content is replaced within a view (a document finished writing). */
  contentKey?: string;
  className?: string;
}) {
  const doc = view !== "preview";
  return (
    <section aria-label="Preview and documents" className={cn("flex min-h-0 flex-col gap-3", className)}>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <div role="tablist" aria-label="What to show" className="switch-track gap-1">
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
                  "relative inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-[620] transition-colors sm:px-4",
                  on
                    ? "text-[var(--switch-on-ink)]"
                    : "text-white hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent",
                )}
              >
                {on && (
                  <motion.span
                    layoutId="workspace-view-tab"
                    className="switch-on absolute inset-0 rounded-full"
                    transition={{ type: "spring", stiffness: 280, damping: 30 }}
                  />
                )}
                <t.icon className="relative h-4 w-4" strokeWidth={2} />
                <span className="relative">{t.label}</span>
              </button>
            );
          })}
        </div>
        {/* V3's iPhone / Android switch, while the phone shows */}
        {!doc && <PlatformSwitch className="h-11 text-[13px] font-[620] tracking-[-0.01em]" />}
      </div>
      <div
        id="workspace-view"
        role="tabpanel"
        aria-labelledby={`tab-${view}`}
        className="relative min-h-0 flex-1"
      >
        {/* the glass sheet stays put from one document to the next; it rises in under the
            first document and fades when the phone comes back */}
        <AnimatePresence initial={false}>
          {doc && (
            <motion.div
              key="sheet"
              aria-hidden="true"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.18, ease: [0.4, 0, 0.2, 1] } }}
              transition={{ type: "spring", stiffness: 240, damping: 30 }}
              className={cn(ui.sheet, "pointer-events-none absolute inset-0 rounded-[22px]")}
            />
          )}
        </AnimatePresence>
        {/* the content swaps in turn: the old one leaves quickly, then the new one rises in, so
            two documents never show through each other */}
        <AnimatePresence initial={false} mode="wait">
          <motion.div
            key={`${view}:${contentKey ?? ""}`}
            // a document scrolls on its own: keyboard users can focus it and scroll with the arrows
            tabIndex={doc ? 0 : undefined}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.14, ease: [0.4, 0, 0.2, 1] } }}
            transition={{ type: "spring", stiffness: 260, damping: 30 }}
            className={cn(
              "absolute inset-0 rounded-[22px] focus-visible:outline-offset-[-3px]",
              doc && "overflow-y-auto overscroll-contain",
            )}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
