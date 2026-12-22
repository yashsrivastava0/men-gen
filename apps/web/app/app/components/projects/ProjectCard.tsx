import { Menu } from "@base-ui/react/menu";
import { ArrowUpRight, Ellipsis, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Phone } from "~/components/phone/Phone";
import { ui } from "~/components/workspace/bits";
import { HOME_SCENARIO, scenarioById } from "~/demo";
import type { DemoProject } from "~/demo/projects";
import { cn } from "~/lib/cn";
import { cardPreview, timeAgo, waitsForApproval } from "./format";
import { StageChip } from "./StageChip";

const MENU_ITEM =
  "flex items-center gap-3 rounded-xl px-3 py-2 outline-none data-[highlighted]:bg-[var(--field)] cursor-pointer";

/**
 * One project on the projects page: a small phone with the app as far as it is drawn, the title,
 * the idea, the stage and the last change. The whole card opens the workspace; the menu deletes
 * (after an inline confirmation, never a browser dialog).
 */
export function ProjectCard({
  project,
  now,
  onDelete,
}: {
  project: DemoProject;
  now: Date;
  onDelete: (id: string) => void;
}) {
  const navigate = useNavigate();
  const scenario = scenarioById(project.scenarioId) ?? HOME_SCENARIO;
  const { screenId, reveal } = cardPreview(project, scenario);
  const accent = scenario.preview.accent;
  const href = `/app/p/${project.id}`;
  const [confirming, setConfirming] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const askId = useId();
  const updated = timeAgo(project.updatedAt, now);

  useEffect(() => {
    if (confirming) cancelRef.current?.focus();
  }, [confirming]);

  const cancel = () => {
    setConfirming(false);
    menuRef.current?.focus();
  };

  return (
    <article
      aria-labelledby={titleId}
      className={cn(
        ui.sheet,
        "group relative flex h-full w-full flex-col overflow-hidden rounded-[var(--radius-glass)] transition-[transform,box-shadow] duration-300 ease-[var(--ease-glide)] hover:-translate-y-1 has-[a:focus-visible]:-translate-y-1",
      )}
    >
      {/* the app, as far as it is drawn */}
      <div
        className="relative h-[200px] shrink-0 overflow-hidden border-b border-[var(--hairline)]"
        style={{
          background: `radial-gradient(110% 95% at 50% 0%, color-mix(in oklab, ${accent} 34%, transparent), transparent 72%)`,
        }}
      >
        <div className="absolute top-6 left-1/2 w-[128px] -translate-x-1/2 transition-transform duration-500 ease-[var(--ease-glide)] group-hover:-translate-y-1.5">
          <Phone
            model={scenario.preview}
            screenId={screenId}
            reveal={reveal}
            still
            placeholders
            label={`Example preview of ${project.title}`}
          />
        </div>
        {project.example && (
          <span className="glass glass-thin absolute top-3 left-3 rounded-full px-2.5 py-1 text-[12px] leading-none font-[650]">
            Example
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col px-4 pt-3.5 pb-4">
        <h2 id={titleId} className="truncate text-[17px] leading-snug font-[650] tracking-[-0.02em]">
          <Link
            to={href}
            viewTransition
            className="outline-none after:absolute after:inset-0 after:z-10 after:rounded-[var(--radius-glass)] after:content-[''] focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-[var(--color-coral)] focus-visible:after:outline-solid"
          >
            {project.title}
          </Link>
        </h2>
        {updated && (
          <p className="mt-0.5 text-[13px] text-[var(--ink-faint)] text-pretty">
            Updated <time dateTime={project.updatedAt}>{updated}</time>
          </p>
        )}
        <p className="mt-2 line-clamp-2 min-h-[2.9em] text-[15px] leading-[1.45] break-words text-[var(--ink-soft)]">
          {project.idea}
        </p>
        <div className="mt-auto flex items-center gap-2 pt-3.5">
          <StageChip stage={project.stage} />
          {waitsForApproval(project) && (
            <span className="min-w-0 truncate text-[13px] font-[620] text-[var(--ink)]">Needs approval</span>
          )}
        </div>
      </div>

      <Menu.Root>
        <Menu.Trigger
          ref={menuRef}
          aria-label={`More for ${project.title}`}
          className="glass glass-thin absolute top-3 right-3 z-20 grid h-8 w-8 place-items-center rounded-full text-[var(--glass-text)] opacity-90 transition-opacity hover:opacity-100 data-[popup-open]:opacity-100"
        >
          <Ellipsis className="h-4 w-4" strokeWidth={2.2} />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner sideOffset={8} align="end" className="z-50">
            <Menu.Popup className="glass glass-strong min-w-44 origin-[var(--transform-origin)] rounded-2xl p-1.5 text-[15px] font-[540] transition-[transform,opacity] duration-200 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0">
              <Menu.Item className={MENU_ITEM} onClick={() => navigate(href, { viewTransition: true })}>
                <ArrowUpRight className="h-4 w-4" strokeWidth={2} /> Open
              </Menu.Item>
              <Menu.Item className={MENU_ITEM} onClick={() => setConfirming(true)}>
                <Trash2 className="h-4 w-4" strokeWidth={2} /> Delete
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>

      <AnimatePresence>
        {confirming && (
          <motion.div
            role="alertdialog"
            aria-labelledby={askId}
            aria-modal="false"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onKeyDown={(e) => {
              if (e.key === "Escape") cancel();
            }}
            className="absolute inset-0 z-30 flex flex-col items-center justify-center rounded-[inherit] p-6 text-center backdrop-blur-xl [background:linear-gradient(var(--glass-strong),var(--glass-strong)),linear-gradient(var(--glass-strong),var(--glass-strong))]"
          >
            <p
              id={askId}
              className="max-w-full text-[17px] leading-snug font-[660] tracking-[-0.02em] text-pretty"
            >
              Delete <span className="break-words">“{project.title}”</span>?
            </p>
            <p className="mt-1.5 text-[15px] leading-[1.45] text-[var(--ink-soft)] text-pretty">
              It is removed from this browser. You can't undo this.
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                ref={cancelRef}
                type="button"
                onClick={cancel}
                className="h-10 rounded-full px-4 text-[15px] font-[600] text-[var(--ink)] transition-colors hover:bg-[var(--field)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onDelete(project.id)}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--hairline)] bg-[var(--field)] px-4 text-[15px] font-[640] text-[var(--ink)] shadow-[0_6px_16px_-10px_var(--glass-shade)] transition-colors hover:bg-[var(--glass-tint)]"
              >
                <Trash2 className="h-4 w-4" strokeWidth={2.1} aria-hidden="true" />
                Delete
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}
