import { ArrowLeft, ChevronRight, FileText } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Code } from "~/components/code/Code";
import { languageOf } from "~/components/code/language";
import { Button } from "~/components/ui/Button";
import { Scroll } from "~/components/ui/Scroll";
import { loadPlanFile } from "~/demo/recordings";
import { cn } from "~/lib/cn";
import { useSession } from "~/session/session";
import type { PlanFile } from "~/session/types";
import { type Folder, folderMeans, foldersOf, wayTo } from "./folders";

/**
 * The plan as files, the way it goes to the build. Nobody has to read them; they are here so that anybody
 * can. On a narrow sheet the list and the file take turns.
 */
export function FilesView({
  files,
  file,
  onFile,
}: {
  files: readonly PlanFile[];
  file: string | null;
  onFile: (path: string | null) => void;
}) {
  const top = useMemo(() => foldersOf(files), [files]);
  const known = files.some((f) => f.path === file) ? file : null;
  return (
    <div className="grid h-full grid-cols-1 border-t border-line @min-[720px]/sheet:grid-cols-[300px_minmax(0,1fr)]">
      <Scroll
        label="Files of the plan"
        className={cn("min-h-0 px-3 py-3", known && "hidden @min-[720px]/sheet:block")}
      >
        <Tree key={known ? "" : "none"} top={top} file={known} onFile={onFile} />
      </Scroll>
      <div
        className={cn(
          "min-h-0 flex-col border-line @min-[720px]/sheet:flex @min-[720px]/sheet:border-l",
          known ? "flex" : "hidden",
        )}
      >
        {known ? (
          <OneFile key={known} path={known} onBack={() => onFile(null)} />
        ) : (
          <div className="m-auto max-w-[46ch] px-8 text-center">
            <p className="t-lead">You do not have to read these</p>
            <p className="t-body mt-1.5 text-ink-soft">
              Everything in them is on the other pages of the plan, in plain words. The build works from the
              files, so they are here to look at, and to keep.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function Tree({ top, file, onFile }: { top: Folder; file: string | null; onFile: (path: string) => void }) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(file ? wayTo(file) : []));
  const toggle = (path: string) => {
    const next = new Set(open);
    if (!next.delete(path)) next.add(path);
    setOpen(next);
  };
  const branch = (folder: Folder) => (
    <ul className={folder.path ? "ml-[17px] border-l border-line pl-1.5" : undefined}>
      {folder.folders.map((f) => (
        <li key={f.path}>
          <button
            type="button"
            aria-expanded={open.has(f.path)}
            onClick={() => toggle(f.path)}
            className="flex min-h-9 w-full items-center gap-2 rounded-[10px] px-2 py-1 text-left hover:bg-hover"
          >
            <ChevronRight
              className={cn(
                "h-4 w-4 shrink-0 text-ink-faint transition-transform duration-200",
                open.has(f.path) && "rotate-90",
              )}
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1">
              <span className="t-label block truncate">{f.name}</span>
              {!folder.path && folderMeans(f.name) && (
                <span className="t-small block truncate text-ink-faint">{folderMeans(f.name)}</span>
              )}
            </span>
            <span className="t-small tabular text-ink-faint">{f.many}</span>
          </button>
          {open.has(f.path) && branch(f)}
        </li>
      ))}
      {folder.files.map((f) => (
        <li key={f.path}>
          <button
            type="button"
            aria-current={f.path === file || undefined}
            onClick={() => onFile(f.path)}
            className={cn(
              "t-body flex min-h-9 w-full items-center gap-2 rounded-[10px] px-2 py-1 text-left hover:bg-hover",
              f.path === file ? "bg-tone-tint font-[600] text-tone-ink" : "text-ink-soft",
            )}
          >
            <FileText className="h-4 w-4 shrink-0 opacity-70" aria-hidden="true" />
            <span className="min-w-0 truncate">{f.name}</span>
          </button>
        </li>
      ))}
    </ul>
  );
  return branch(top);
}

function OneFile({ path, onBack }: { path: string; onBack: () => void }) {
  const { recording, file: ask } = useSession();
  /** Undefined while it is loading, null when there is only the name. */
  const [text, setText] = useState<string | null>();
  const slug = recording?.slug;
  useEffect(() => {
    let current = true;
    const show = (t: string | null) => current && setText(t);
    (slug ? loadPlanFile(slug, path) : ask(path)).then(show, () => show(null));
    return () => {
      current = false;
    };
  }, [slug, ask, path]);
  return (
    <>
      <div className="flex min-h-12 items-center gap-2 px-5 py-1.5">
        <Button
          size="sm"
          look="quiet"
          onClick={onBack}
          className="-ml-3 @min-[720px]/sheet:hidden"
          aria-label="Back to all files"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All files
        </Button>
        <h2 className="t-label min-w-0 truncate">{path}</h2>
      </div>
      <div className="min-h-0 flex-1">
        {typeof text === "string" && <Code path={path} language={languageOf(path)} text={text} />}
        {text === null && (
          <p className="t-body mx-auto max-w-[44ch] px-8 pt-16 text-center text-ink-soft">
            {recording
              ? "This example only kept the names of its files. In a plan of your own, each one opens here."
              : "The text of this file could not be loaded. Try it again in a moment."}
          </p>
        )}
      </div>
    </>
  );
}
