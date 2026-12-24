import { ArrowLeft, ChevronRight, FileText, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Code } from "~/components/code/Code";
import { languageOf } from "~/components/code/language";
import { Button } from "~/components/ui/Button";
import { Scroll } from "~/components/ui/Scroll";
import { loadPlanFile } from "~/demo/recordings";
import { cn } from "~/lib/cn";
import { useSession } from "~/session/session";
import type { PlanFile } from "~/session/types";
import { codesIn, subjectOf } from "./codes";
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

/** What came when the file was opened: its text, only its name, or nothing because it did not work. */
type Came = { text: string } | "name" | "failed";

function OneFile({ path, onBack }: { path: string; onBack: () => void }) {
  const { recording, file: ask } = useSession();
  const [came, setCame] = useState<Came | null>(null);
  const [tries, setTries] = useState(0);
  const slug = recording?.slug;
  // biome-ignore lint/correctness/useExhaustiveDependencies: another try asks again
  useEffect(() => {
    let current = true;
    const show = (now: Came) => current && setCame(now);
    (slug ? loadPlanFile(slug, path) : ask(path)).then(
      (text) => show(text !== null ? { text } : slug ? "name" : "failed"),
      () => show("failed"),
    );
    return () => {
      current = false;
    };
  }, [slug, ask, path, tries]);
  const text = came !== null && typeof came === "object" ? came.text : null;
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
      {text !== null && <InWords path={path} text={text} />}
      <div className="min-h-0 flex-1">
        {text !== null && <Code path={path} language={languageOf(path)} text={text} />}
        {came === null && <Opening />}
        {came === "name" && (
          <p className="t-body mx-auto max-w-[44ch] px-8 pt-16 text-center text-ink-soft">
            This example only kept the names of its files. In a plan of your own, each one opens here.
          </p>
        )}
        {came === "failed" && (
          <div role="alert" className="mx-auto max-w-[44ch] px-8 pt-16 text-center">
            <p className="t-lead">This file did not open</p>
            <p className="t-body mt-1 text-ink-soft">
              Your plan is safe. Look at your connection, then try it again.
            </p>
            <Button
              className="mt-4"
              onClick={() => {
                setCame(null);
                setTries(tries + 1);
              }}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" /> Try again
            </Button>
          </div>
        )}
      </div>
    </>
  );
}

/** What the file is about, and what the codes in it stand for. */
function InWords({ path, text }: { path: string; text: string }) {
  const subject = useMemo(() => subjectOf(path, text), [path, text]);
  const codes = useMemo(() => codesIn(text), [text]);
  if (!subject && codes.length === 0) return null;
  return (
    <div className="t-small -mt-1.5 px-5 pb-3 text-ink-soft">
      {subject && (
        <p className="t-body">
          The {subject.kind} <span className="font-[600] text-ink">{subject.name}</span>
        </p>
      )}
      {codes.length > 0 && (
        <dl className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5">
          {codes.map(({ code, means }) => (
            <div key={code} className="flex gap-1.5">
              <dt className="font-mono font-[600] text-ink">{code}</dt>
              <dd>{means}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

/** Lines where the text will be. A file that opens at once shows none of it. */
const Opening = () => (
  <div className="px-5 pt-4 opacity-100 transition-opacity delay-300 duration-300 starting:opacity-0">
    <p role="status" className="sr-only">
      Opening the file
    </p>
    <div aria-hidden="true" className="flex flex-col gap-3.5 motion-safe:animate-pulse">
      {[38, 62, 54, 0, 71, 46, 66, 58, 0, 34, 60].map((w, i) => (
        <span key={i} className="h-3 rounded-full bg-sunk" style={{ width: `${w}%` }} />
      ))}
    </div>
  </div>
);
