import { type ReactNode, useEffect, useMemo, useState } from "react";
import { linesOf } from "~/components/brief/brief";
import "~/components/brief/brief.css";
import { Line } from "~/components/brief/Line";
import { originsOf } from "~/components/brief/origins";
import { Code } from "~/components/code/Code";
import type { PreviewModel } from "~/components/phone/types";
import type { PlanIndex } from "~/components/plan/planIndex";
import { Question } from "~/components/questions/Question";
import { Button } from "~/components/ui/Button";
import { Stamp } from "~/components/ui/bits";
import type { Answer, BriefRow } from "~/session/types";
import { MapPicture } from "../MapPicture";
import { useAlive } from "../useAlive";
import type { Beats, Scene } from "./path";
import type { Story } from "./story";

/** One scene: a sheet with its idea and the piece of the workspace it is about, and the phone's place. */
export function SceneFrame({
  id,
  over,
  title,
  words,
  phone,
  children,
}: {
  id: Scene;
  /** The title of the whole journey, on its first sheet. */
  over?: ReactNode;
  title: string;
  words: ReactNode;
  phone: ReactNode;
  children: ReactNode;
}) {
  return (
    <li className="journey-step" data-step={id}>
      <article data-scene={id} aria-labelledby={`journey-${id}`} className="journey-scene">
        <div className="journey-sheet paper sheet">
          <header className="journey-head">
            {over}
            <h3 id={`journey-${id}`} className="t-page">
              {title}
            </h3>
            <p className="t-body mt-1.5 text-pretty text-ink-soft">{words}</p>
          </header>
          {children}
        </div>
        <div className="journey-spot" data-spot="">
          {phone}
        </div>
      </article>
    </li>
  );
}

/** A question of the recording. It is answered as the page scrolls, until the visitor answers it. */
export function AskPaper({
  story,
  picked,
  onOwn,
}: {
  story: Story;
  picked: Beats["picked"];
  /** The visitor's own answer; undefined when they took it back. */
  onOwn: (answered: boolean) => void;
}) {
  const [own, setOwn] = useState<{ answer: Answer | undefined } | null>(null);
  const recorded: Answer | undefined =
    picked === 0 ? undefined : { kind: "picks", ids: story.ask.picks.slice(0, picked) };
  return (
    <div className="journey-ask">
      <p className="t-label tabular mb-1.5 text-ink-soft">
        Question {story.ask.number} of {story.ask.of}
      </p>
      <Question
        card={story.ask.card}
        level={3}
        answer={own ? own.answer : recorded}
        onAnswer={(answer) => {
          setOwn({ answer });
          onOwn(answer !== undefined);
        }}
      />
    </div>
  );
}

/** A few lines of the Brief as the project page shows them. One that we only assumed is corrected. */
export function BriefPaper({ story, corrected }: { story: Story; corrected: boolean }) {
  const [own, setOwn] = useState<Record<string, string>>({});
  const origin = useMemo(() => originsOf(story.said), [story]);
  const said = (row: BriefRow) =>
    own[row.id] ?? (corrected && row.id === story.correction.rowId ? story.correction.value : row.value);
  return (
    <div className="brief-doc">
      <div className="brief-page journey-brief">
        <dl>
          {story.rows.map((row) => {
            const value = said(row);
            const changed = linesOf(value).join() !== linesOf(row.value).join();
            return (
              <Line
                key={row.id}
                name={row.id}
                label={row.label}
                called={row.label}
                value={value}
                source={changed ? "you" : row.source}
                origin={changed ? { text: "You changed this line." } : origin(row)}
                changed={
                  changed
                    ? {
                        was: linesOf(row.value).join(", "),
                        undo: () => setOwn((o) => ({ ...o, [row.id]: linesOf(row.value).join("\n") })),
                      }
                    : undefined
                }
                onSave={async (text) => {
                  setOwn((o) => ({ ...o, [row.id]: text }));
                  return { ok: true };
                }}
              />
            );
          })}
        </dl>
      </div>
    </div>
  );
}

/**
 * The plan's map. The phone's screen is the first on it, the others are drawn around it, and then the plan
 * can be approved: the button takes the corner of the sheet in which the phone stood before.
 */
export function MapPaper({
  index,
  model,
  beats,
  named,
}: {
  index: PlanIndex;
  model: PreviewModel;
  beats: Pick<Beats, "drawn" | "landed" | "complete" | "approved">;
  /** No phone is on its way over the map. */
  named: boolean;
}) {
  const written = useMemo(() => {
    const others = index.screens.map((s) => s.screen.id).filter((id) => id !== "bill");
    const some = others.slice(0, Math.round(others.length * beats.drawn));
    return new Set(beats.landed ? ["bill", ...some] : some);
  }, [index, beats.drawn, beats.landed]);
  const alive = useAlive();
  const [pressed, setPressed] = useState(false);
  const approved = pressed || beats.approved;
  // the stamp says when: the moment it was set down
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (approved) setAt(Date.now());
  }, [approved]);
  return (
    <>
      <div className="journey-corner">
        {alive && approved && at > 0 ? (
          <Stamp approval={{ gate: "plan", version: 1, hash: "", at, by: "You" }} press />
        ) : approved ? (
          <p className="t-lead text-ok-ink">Plan approved</p>
        ) : (
          <Button
            look="approve"
            className={`transition-opacity duration-300 ${beats.complete ? "" : "invisible opacity-0"}`}
            onClick={() => setPressed(true)}
          >
            Approve the plan
          </Button>
        )}
      </div>
      <MapPicture
        index={index}
        model={model}
        written={written}
        named={named}
        room={ROOM}
        className="journey-map"
      />
      <p className="sr-only">
        {index.areas
          .map((a) => `${a.area.name}: ${a.screens.map((s) => s.screen.name).join(", ")}.`)
          .join(" ")}
      </p>
    </>
  );
}
const ROOM = { w: 1080, h: 420 };

/** The file of one screen, written as the page scrolls. Its text is the recording's own. */
export function CodePaper({ story, written }: { story: Story; written: number }) {
  const alive = useAlive();
  const { path, text, line } = story.code;
  const cut = path.lastIndexOf("/") + 1;
  const so = text.slice(0, Math.round(text.length * written));
  return (
    <section
      aria-label="Code"
      className="journey-code flex min-w-0 flex-col overflow-hidden rounded-[14px] bg-code text-code-ink"
    >
      <header className="flex h-11 shrink-0 items-center border-b border-code-line px-4 text-[13px]">
        <p className="min-w-0 truncate">
          <span className="text-code-faint">{path.slice(0, cut).split("/").join(" / ")}</span>
          <span className="font-[580]">{path.slice(cut)}</span>
        </p>
      </header>
      <div className="min-h-0 flex-1" inert>
        {alive ? (
          <Code path={path} language="tsx" text={so} writing={written < 1} className="h-full" />
        ) : (
          <div className="code-view h-full overflow-hidden">
            <pre className="code-plain">{text}</pre>
          </div>
        )}
      </div>
      <footer className="border-t border-code-line px-4 py-2.5 text-[13px] leading-[1.4] text-code-soft">
        <p>
          <span className="font-[620] text-code-ink">Line {line}</span> is the service charge from the Brief.
          This code was written before: our builder is not connected yet.
        </p>
      </footer>
    </section>
  );
}
