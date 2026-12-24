import { ArrowUpRight, Ellipsis, PencilLine, Trash2 } from "lucide-react";
import { type KeyboardEvent, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { MenuButton } from "~/components/ui/MenuButton";
import { cn } from "~/lib/cn";
import { type SavedProject, useProjects } from "~/session/projects";
import type { ProjectSummary } from "~/session/status";

/** The link that opens a project; the focus returns to it when a deleted project comes back. */
export const linkId = (id: string) => `open-${id}`;

/** What can be done with a project in the list, the same by menu and by key. */
export function useProjectActions(
  project: SavedProject,
  summary: ProjectSummary,
  onDelete: (id: string) => void,
) {
  const navigate = useNavigate();
  const [naming, setNaming] = useState(false);
  const link = useRef<HTMLAnchorElement>(null);
  const href = `/app/p/${project.id}/${summary.step}`;
  const onRename = () => setNaming(true);
  const remove = () => onDelete(project.id);
  return {
    href,
    naming,
    onNamed: (name?: string) => {
      if (name) useProjects.getState().update(project.id, { name });
      setNaming(false);
      requestAnimationFrame(() => link.current?.focus());
    },
    menu: { onOpen: () => navigate(href), onRename, onDelete: remove },
    /** For the project's link: F2 renames, Delete deletes (it can be brought back). */
    keys: {
      ref: link,
      id: linkId(project.id),
      "aria-keyshortcuts": "F2 Delete",
      onKeyDown: (e: KeyboardEvent) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        if (e.key === "F2") onRename();
        else if (e.key === "Delete" || e.key === "Backspace") remove();
        else return;
        e.preventDefault();
      },
    },
  };
}

export const ProjectMenu = ({
  name,
  onOpen,
  onRename,
  onDelete,
  className,
}: {
  name: string;
  onOpen: () => void;
  onRename: () => void;
  onDelete: () => void;
  className?: string;
}) => (
  <MenuButton
    aria-label={`More for ${name}`}
    entries={[
      { label: "Open", icon: ArrowUpRight, onPick: onOpen },
      { label: "Rename", icon: PencilLine, keys: "F2", onPick: onRename, focuses: true },
      { label: "Delete", icon: Trash2, keys: "Del", onPick: onDelete, focuses: true },
    ]}
    className={cn(
      "relative grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink-faint transition-colors duration-200 after:absolute after:inset-[-4px] after:content-[''] hover:bg-hover hover:text-ink focus-visible:rounded-full data-[popup-open]:bg-hover data-[popup-open]:text-ink",
      className,
    )}
  >
    <Ellipsis className="h-[18px] w-[18px]" aria-hidden="true" />
  </MenuButton>
);
