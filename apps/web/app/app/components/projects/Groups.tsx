import { Search, X } from "lucide-react";
import { type ReactNode, type RefObject, useEffect, useState } from "react";
import { Button, IconButton } from "~/components/ui/Button";
import { Kbd } from "~/components/ui/Tip";
import { cn } from "~/lib/cn";
import type { SavedProject } from "~/session/projects";
import { nameOf } from "~/session/standing";
import { count } from "~/session/wording";
import { Gone } from "./Gone";
import { type Entry, GROUPS, type GroupId, matches } from "./list";
import { ProjectRow } from "./ProjectRow";

const HEAD: Record<GroupId, string> = {
  you: "Waiting for you",
  mobigen: "Working now",
  done: "Done",
};

/** A long group shows this many first. */
const FIRST = 12;

interface Shared {
  now: number;
  many: boolean;
  onDelete: (id: string) => void;
  onUndo: (project: SavedProject) => void;
}

/** Everything else, by what it needs from the person. With many projects there is a search on top. */
export function Groups({
  groups,
  after,
  find,
  children,
  ...shared
}: Shared & {
  /** What stands above the list when no project needs a sheet of its own. */
  children?: ReactNode;
  groups: Record<GroupId, Entry[]>;
  /** The first sheet already shows one of the waiting projects. */
  after: boolean;
  find: RefObject<HTMLInputElement | null>;
}) {
  const [query, setQuery] = useState("");
  const [only, setOnly] = useState<GroupId | null>(null);
  const searching = shared.many && query.trim() !== "";
  const shown = GROUPS.map((id) => ({
    id,
    entries: searching ? groups[id].filter((e) => matches(e, query)) : groups[id],
  })).filter((g) => g.entries.length > 0);
  const total = shown.reduce((n, g) => n + g.entries.filter((e) => !e.gone).length, 0);
  if (shown.length === 0 && !searching) return null;
  return (
    <section aria-label="All projects" className="paper sheet px-4 py-5 sm:px-8 sm:py-7 relative">
      {children}
      {shared.many && (
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <Find query={query} onQuery={setQuery} field={find} />
          <fieldset aria-label="Show" className="flex flex-wrap gap-1.5">
            {GROUPS.filter((id) => groups[id].length > 0).map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={only === id}
                onClick={() => setOnly(only === id ? null : id)}
                className="t-mark flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-3.5 text-ink-soft transition-colors duration-200 hover:bg-hover hover:text-ink focus-visible:rounded-full aria-pressed:border-transparent aria-pressed:bg-ink aria-pressed:text-paper"
              >
                {HEAD[id]} <span className="tabular font-[500] opacity-80">{groups[id].length}</span>
              </button>
            ))}
          </fieldset>
          <p role="status" className="sr-only">
            {searching ? `${count(total, "project")} found` : ""}
          </p>
        </div>
      )}
      {searching && total === 0 && (
        <div className="py-6">
          <p className="t-lead">No project has “{query.trim()}” in it</p>
          <p className="t-body mt-1 text-ink-soft">
            Search looks at names, ideas and what a project is waiting for.
          </p>
          <Button size="sm" className="mt-4" onClick={() => setQuery("")}>
            Show all projects
          </Button>
        </div>
      )}
      <div className="grid gap-x-3 gap-y-7 lg:grid-cols-2">
        {shown
          .filter((g) => !only || g.id === only || searching)
          .map(({ id, entries }) => (
            <Group
              key={id}
              id={id}
              entries={entries}
              also={after && id === "you"}
              all={searching}
              {...shared}
            />
          ))}
      </div>
    </section>
  );
}

function Group({
  id,
  entries,
  also,
  all,
  now,
  many,
  onDelete,
  onUndo,
}: Shared & { id: GroupId; entries: Entry[]; also: boolean; all: boolean }) {
  const [open, setOpen] = useState(false);
  const here = entries.filter((e) => !e.gone).length;
  const alone = !many && entries.length === 1;
  const shown = many && !all && !open ? entries.slice(0, FIRST) : entries;
  return (
    // two short groups share a line
    <section aria-labelledby={`group-${id}`} className={cn("min-w-0", alone || "lg:col-span-2")}>
      <h2 id={`group-${id}`} className="t-lead">
        {also ? "Also waiting for you" : HEAD[id]}
        {here > 3 && <span className="tabular ml-2 font-[480] text-ink-faint">{here}</span>}
      </h2>
      <ul className={cn("mt-3 grid", alone || "lg:grid-cols-2", many ? "gap-2" : "gap-3")}>
        {shown.map((e) => (
          <li key={e.project.id} className={cn("flex min-w-0", e.gone && "items-center")}>
            {e.gone ? (
              <Gone
                text={`${nameOf(e.project)} is deleted.`}
                undo="Bring it back"
                onUndo={() => onUndo(e.project)}
              />
            ) : (
              <ProjectRow entry={e} now={now} small={many} onDelete={onDelete} />
            )}
          </li>
        ))}
      </ul>
      {shown.length < entries.length && (
        <Button size="sm" className="mt-3" onClick={() => setOpen(true)}>
          Show {entries.length - shown.length} more
        </Button>
      )}
    </section>
  );
}

/** The search of a long list. "/" jumps into it, Escape empties it. */
function Find({
  query,
  onQuery,
  field,
}: {
  query: string;
  onQuery: (query: string) => void;
  field: RefObject<HTMLInputElement | null>;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const at = document.activeElement;
      if (at instanceof HTMLInputElement || at instanceof HTMLTextAreaElement) return;
      e.preventDefault();
      field.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [field]);
  return (
    <div className="relative min-w-0 flex-1 basis-64">
      <Search
        className="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint"
        aria-hidden="true"
      />
      <input
        ref={field}
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onQuery("");
        }}
        type="text"
        aria-label="Find a project"
        aria-keyshortcuts="/"
        placeholder="Find a project"
        className="t-body h-11 w-full rounded-full bg-sunk pr-12 pl-10.5 text-ink outline-none placeholder:text-ink-faint focus:shadow-[inset_0_0_0_2px_var(--paper-focus)]"
      />
      <span className="absolute top-1/2 right-1.5 grid h-9 min-w-9 -translate-y-1/2 place-items-center">
        {query ? (
          <IconButton label="Empty the search" tip={false} size={32} onClick={() => onQuery("")}>
            <X className="h-4 w-4" />
          </IconButton>
        ) : (
          <Kbd>/</Kbd>
        )}
      </span>
    </div>
  );
}
