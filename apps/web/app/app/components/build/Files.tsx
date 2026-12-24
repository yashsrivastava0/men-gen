import { Braces, Database, FileCheck2, FileCode2, type LucideIcon } from "lucide-react";
import { memo, useEffect, useMemo, useRef } from "react";
import { cn } from "~/lib/cn";
import { useStudio } from "~/session/session";
import { byFolder } from "./screens";

const iconOf = (path: string): LucideIcon =>
  /\.(test|spec)\.\w+$/.test(path)
    ? FileCheck2
    : path.endsWith(".sql")
      ? Database
      : path.endsWith(".json")
        ? Braces
        : FileCode2;

/** The app's files by folder: written, being written, still to come. */
export const Files = memo(function Files({
  open,
  onOpen,
  className,
}: {
  open: string | null;
  onOpen: (path: string) => void;
  className?: string;
}) {
  // the list changes when a file starts or ends, not with every letter
  const lines = useStudio((s) => (s.build?.files ?? []).map((f) => `${f.state} ${f.path}`));
  const folders = useMemo(
    () =>
      byFolder(
        lines.map((l) => {
          const [state = "", ...path] = l.split(" ");
          return { state, path: path.join(" ") };
        }),
      ),
    [lines],
  );
  const box = useRef<HTMLElement>(null);
  const writing = lines.find((l) => l.startsWith("writing "));
  // where the list is going: while it still moves, its place now says nothing about where it will stop
  const going = useRef<number | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: follows the file being written, else the open one
  useEffect(() => {
    const list = box.current;
    const row = list?.querySelector<HTMLElement>(writing ? "[data-writing]" : "[aria-current]");
    if (!list || !row) return;
    const from = going.current ?? list.scrollTop;
    if (row.offsetTop >= from + 40 && row.offsetTop <= from + list.clientHeight - 70) return;
    const most = list.scrollHeight - list.clientHeight;
    going.current = Math.max(0, Math.min(most, row.offsetTop - list.clientHeight / 2));
    list.scrollTo({ top: going.current, behavior: "smooth" });
  }, [writing, writing ? null : open]);

  return (
    <nav
      ref={box}
      aria-label="Files"
      onScrollEnd={() => {
        going.current = null;
      }}
      className={cn("relative scroll-py-8 overflow-y-auto py-2.5", className)}
    >
      {folders.map(({ folder, files }) => (
        <section key={folder} aria-label={folder || "Top folder"}>
          {folder && (
            <h3
              className="truncate px-4 pt-3 pb-1 text-[12px] leading-4 font-[520] text-code-faint"
              title={folder}
            >
              {folder.split("/").join(" / ")}
            </h3>
          )}
          <ul>
            {files.map((f) => {
              const name = f.path.slice(f.path.lastIndexOf("/") + 1);
              const Icon = iconOf(f.path);
              const here = f.path === open;
              return (
                <li key={f.path}>
                  <button
                    type="button"
                    disabled={f.state === "waiting"}
                    aria-current={here || undefined}
                    data-writing={f.state === "writing" || undefined}
                    onClick={() => onOpen(f.path)}
                    className={cn(
                      "flex h-[27px] w-full items-center gap-2 px-4 text-left text-[13px] leading-none font-[480] transition-colors",
                      f.state === "waiting" ? "text-code-faint" : "text-code-ink hover:bg-white/6",
                      here && "bg-white/9 font-[580] hover:bg-white/9",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 text-code-soft" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{name}</span>
                    {f.state === "writing" && (
                      <>
                        <span aria-hidden="true" className="code-pulse" />
                        <span className="sr-only">, being written</span>
                      </>
                    )}
                    {f.state === "waiting" && <span className="sr-only">, not written yet</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </nav>
  );
});
