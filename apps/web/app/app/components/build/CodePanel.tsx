import { Check, ChevronDown, Copy, PenLine } from "lucide-react";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { Code } from "~/components/code/Code";
import { Sheet } from "~/components/ui/Modal";
import { cn } from "~/lib/cn";
import { useSession, useStudio } from "~/session/session";
import { count } from "~/session/wording";
import { useBench } from "./bench";
import { Files } from "./Files";
import { linesIn } from "./screens";

/** From this width the file list stands beside the code; under it, the files open in a sheet. */
const LISTED = 640;

/** Measured when the panel changes size. A size container would be checked again with every line written. */
function useRoom() {
  const box = useRef<HTMLElement>(null);
  const [room, setRoom] = useState(false);
  useLayoutEffect(() => {
    if (!box.current) return;
    setRoom(box.current.clientWidth >= LISTED);
    const watch = new ResizeObserver(([entry]) => setRoom((entry?.contentRect.width ?? 0) >= LISTED));
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
  return [box, room] as const;
}

/**
 * The code as it is written: the files on the left, the open one in the look of an editor. Text arrives
 * many times a second, so only the parts that show it (`OpenFile`, `Lines`) listen to it.
 */
export function CodePanel({ className }: { className?: string }) {
  const active = useStudio((s) => s.build?.activePath ?? null);
  const picked = useBench((s) => s.file);
  const pick = useBench((s) => s.pick);
  const path = picked ?? active;
  const part = useStudio((s) => {
    const taskId = s.build?.files.find((f) => f.path === path)?.taskId;
    return s.build?.tasks.find((t) => t.id === taskId)?.title;
  });
  const writing = useStudio((s) => s.build?.files.find((f) => f.state === "writing")?.path ?? null);
  const written = useStudio((s) => s.build?.files.filter((f) => f.state === "saved").length ?? 0);
  const all = useStudio((s) => s.build?.files.length ?? 0);
  const [listed, setListed] = useState(false);
  const [box, room] = useRoom();
  const open = useCallback(
    (next: string) => {
      pick({ file: next === writing ? null : next });
      setListed(false);
    },
    [pick, writing],
  );
  const cut = path ? path.lastIndexOf("/") + 1 : 0;

  return (
    <section
      ref={box}
      aria-label="Code"
      className={cn(
        "flex min-w-0 overflow-hidden rounded-[20px] bg-code text-code-ink shadow-[var(--paper-shadow)]",
        className,
      )}
    >
      {room && (
        <Files
          open={path}
          onOpen={open}
          className="code-files w-[204px] shrink-0 border-r border-code-line"
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-11 shrink-0 items-center gap-1 border-b border-code-line pr-1.5 pl-4">
          {room ? (
            <p className="min-w-0 truncate text-[13px]">
              <span className="text-code-faint">{path?.slice(0, cut).split("/").join(" / ")}</span>
              <span className="font-[580]">{path?.slice(cut)}</span>
            </p>
          ) : (
            <button
              type="button"
              onClick={() => setListed(true)}
              aria-haspopup="dialog"
              className="-ml-2 flex h-9 min-w-0 items-center gap-1.5 rounded-full px-2 hover:bg-white/7"
            >
              <span className="truncate text-[13px] font-[580]">{path ? path.slice(cut) : "Files"}</span>
              <ChevronDown className="h-4 w-4 shrink-0 text-code-soft" aria-hidden="true" />
            </button>
          )}
          {part && <p className="ml-auto min-w-0 truncate pr-1 pl-3 text-[13px] text-code-soft">{part}</p>}
          {path && <CopyFile path={path} className={part ? "" : "ml-auto"} />}
        </header>
        <OpenFile path={path} />
        <footer className="tabular flex h-9 shrink-0 items-center gap-4 border-t border-code-line pr-1.5 pl-4 text-[13px] text-code-soft">
          <span>
            {written} of {count(all, "file")} written
          </span>
          {picked && writing && picked !== writing ? (
            <button
              type="button"
              onClick={() => pick({ file: null })}
              className="t-mark ml-auto flex h-7 items-center gap-1.5 rounded-full bg-white/10 px-3 text-code-ink hover:bg-white/16"
            >
              <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
              Go to the file being written
            </button>
          ) : (
            <Lines path={path} />
          )}
        </footer>
      </div>
      <Sheet open={listed} onOpenChange={setListed} title="Files">
        <div className="-mx-5 -mb-3 bg-code text-code-ink">
          <Files open={path} onOpen={open} className="max-h-[60dvh]" />
        </div>
      </Sheet>
    </section>
  );
}

function OpenFile({ path }: { path: string | null }) {
  const file = useStudio((s) => s.build?.files.find((f) => f.path === path));
  if (!file)
    return <p className="flex-1 p-5 text-[13px] text-code-soft">The first file opens in a moment.</p>;
  return (
    <Code
      path={file.path}
      language={file.language}
      text={file.text}
      writing={file.state === "writing"}
      className="min-h-0 flex-1"
    />
  );
}

function Lines({ path }: { path: string | null }) {
  const lines = useStudio((s) => linesIn(s.build?.files.find((f) => f.path === path)?.text ?? ""));
  return path && <span className="ml-auto pr-2.5">{count(lines, "line")}</span>;
}

function CopyFile({ path, className }: { path: string; className?: string }) {
  const { store } = useSession();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      const text = store.getState().state.build?.files.find((f) => f.path === path)?.text ?? "";
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // the browser said no; the text can still be selected
    }
  };
  const Icon = copied ? Check : Copy;
  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-label={copied ? "Copied" : "Copy this file"}
      className={cn(
        "grid h-8 w-8 shrink-0 place-items-center rounded-full text-code-soft hover:bg-white/8 hover:text-code-ink",
        className,
      )}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}
