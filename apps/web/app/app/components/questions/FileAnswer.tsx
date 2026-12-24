import { FileText, FileUp, Link2, X } from "lucide-react";
import { useRef, useState } from "react";
import { LinkForm, linkName } from "~/components/studio/LinkForm";
import { Busy, IconButton } from "~/components/ui/Button";
import { cn } from "~/lib/cn";
import { isPicture, PICTURES_LATER } from "~/lib/pictures";
import { ownWords } from "~/session/answers";
import { useSend, useSession } from "~/session/session";
import type { AnswerProps } from "./Question";

/** Between the names of things given; also what the conversation shows. */
const AND = ", ";

/** A file or a link. A file is only offered where somebody can take it; a link always works. */
export function FileAnswer({ answer, onAnswer }: AnswerProps) {
  const session = useSession();
  const send = useSend();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const given = ownWords(answer).split(AND).filter(Boolean);
  const say = (names: string[]) => onAnswer({ kind: "text", text: [...new Set(names)].join(AND) });

  const attach = async (file: File | undefined) => {
    if (!file || !session.attach) return;
    if (isPicture(file)) return setProblem(PICTURES_LATER);
    setBusy(true);
    setProblem(null);
    const result = await session.attach(file);
    setBusy(false);
    if (result.ok) say([...given, file.name.replaceAll(AND, " ")]);
    else setProblem(result.text);
  };
  const link = async (url: string) => {
    setProblem(null);
    const result = await send({ type: "add_link", url });
    if (result.ok) say([...given, linkName(url)]);
    else setProblem(result.text);
  };

  return (
    // set `dense`, the file and the link stand side by side: a column with a reply over it has room for one row
    <div className="flex flex-col gap-3 pb-1.5 group-data-[density=dense]/q:flex-row group-data-[density=dense]/q:flex-wrap group-data-[density=dense]/q:gap-2">
      {session.attach && (
        <>
          <button
            type="button"
            data-answer=""
            aria-busy={busy || undefined}
            onClick={() => !busy && input.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              void attach(e.dataTransfer.files[0]);
            }}
            className={cn(
              "flex w-full items-center gap-3 rounded-[16px] border-[1.5px] border-dashed border-line-strong bg-row px-4 py-4 text-left transition-[background-color,border-color] duration-150 hover:bg-hover",
              "group-data-[density=dense]/q:w-auto group-data-[density=dense]/q:gap-2 group-data-[density=dense]/q:rounded-[10px] group-data-[density=dense]/q:px-3 group-data-[density=dense]/q:py-0",
              over && "border-tone-rim bg-tone-tint",
            )}
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-tone-tint text-tone-ink group-data-[density=dense]/q:w-auto group-data-[density=dense]/q:bg-transparent">
              {busy ? <Busy /> : <FileUp className="h-[18px] w-[18px]" aria-hidden="true" />}
            </span>
            <span className="min-w-0">
              <span className="t-label block">
                {busy ? "Adding your file" : "Choose a file"}
                {!busy && (
                  <span className="group-data-[density=dense]/q:sr-only pointer-coarse:hidden">
                    , or drop it here
                  </span>
                )}
              </span>
              <span className="t-small block text-ink-soft group-data-[density=dense]/q:hidden">
                A menu, a price list, a brand guide
              </span>
            </span>
          </button>
          <input
            ref={input}
            type="file"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              void attach(file);
            }}
          />
        </>
      )}
      <LinkForm
        label={session.attach ? "Or a link to it" : "A link to it, or to your current site"}
        onAdd={(url) => void link(url)}
      />
      {given.length > 0 && (
        <ul className="flex w-full flex-wrap gap-1.5">
          {given.map((name) => {
            const Icon = name.includes("/") || !/\.\w{2,5}$/.test(name) ? Link2 : FileText;
            return (
              <li
                key={name}
                className="t-mark flex h-8 max-w-full items-center gap-1.5 rounded-full bg-tone-tint pr-1 pl-3 text-tone-ink"
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{name}</span>
                <IconButton
                  label={`Leave out ${name}`}
                  size={28}
                  tip={false}
                  className="-my-1"
                  onClick={() => say(given.filter((x) => x !== name))}
                >
                  <X className="h-3.5 w-3.5" />
                </IconButton>
              </li>
            );
          })}
        </ul>
      )}
      {problem && (
        <p role="alert" className="t-small w-full text-bad-ink">
          {problem}
        </p>
      )}
    </div>
  );
}
