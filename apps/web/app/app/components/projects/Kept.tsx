import { Download, Trash2 } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Button } from "~/components/ui/Button";
import { saveText } from "~/lib/download";
import { useProjects } from "~/session/projects";
import { count } from "~/session/wording";
import { useUi } from "~/state/ui";
import { deleteEverything, keptFile, keptSize } from "./keeping";

/** What this browser keeps of the person: to see it, take it along as a file, or delete it. */
export function Kept() {
  const projects = useProjects((s) => s.projects);
  const { userName, draftIdea } = useUi();
  const [sure, setSure] = useState(false);
  const own = Object.values(projects).filter((p) => !p.seeded);
  const live = own.some((p) => p.source === "live");
  // biome-ignore lint/correctness/useExhaustiveDependencies: measured again whenever the projects change
  const size = useMemo(keptSize, [projects]);
  const idea = draftIdea.trim();
  return (
    <section aria-labelledby="kept" className="paper sheet px-5 py-7 sm:px-9">
      <h2 id="kept" className="t-head">
        What this browser keeps
      </h2>
      <p className="t-body mt-1.5 max-w-[60ch] text-pretty text-ink-soft">
        Your projects are saved in this browser, on this device. Another browser does not have them, and they
        are gone when you clear this site’s data.
        {live &&
          " Our agents also keep the live projects they work on; deleting them here does not delete them there."}
      </p>
      <dl className="mt-5 divide-y divide-line border-y border-line">
        <Item name="Projects">
          {own.length > 0
            ? `${count(own.length, "project")} with every answer, ${size}`
            : "None of your own yet"}
        </Item>
        <Item name="The idea you were typing">{idea ? `“${idea}”` : "Nothing"}</Item>
        <Item name="Your name">{userName || "Nothing"}</Item>
        <Item name="Settings">The choices on this page</Item>
      </dl>
      {sure ? (
        <Sure projects={own.length} onKeep={() => setSure(false)} />
      ) : (
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Button
            onClick={() =>
              saveText("mobigen-projects.json", keptFile(projects, Date.now()), "application/json")
            }
          >
            <Download className="h-[18px] w-[18px]" aria-hidden="true" /> Save as a file
          </Button>
          <Button look="danger" onClick={() => setSure(true)}>
            <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" /> Delete everything
          </Button>
        </div>
      )}
    </section>
  );
}

const Item = ({ name, children }: { name: string; children: React.ReactNode }) => (
  <div className="flex flex-wrap gap-x-6 gap-y-0.5 py-3">
    <dt className="t-label w-52 shrink-0">{name}</dt>
    <dd className="t-body line-clamp-2 min-w-0 flex-1 basis-60 break-words text-ink-soft">{children}</dd>
  </div>
);

/** The one thing here that cannot be undone, so it says first what goes. The focus is on keeping it. */
function Sure({ projects, onKeep }: { projects: number; onKeep: () => void }) {
  const navigate = useNavigate();
  const keep = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => keep.current?.focus(), []);
  const what = projects > 0 ? `${count(projects, "project")}, the idea you typed, your name` : "Your name";
  return (
    <div
      role="alertdialog"
      aria-labelledby={id}
      aria-describedby={`${id}-text`}
      onKeyDown={(e) => {
        if (e.key === "Escape") onKeep();
      }}
      className="mt-6 rounded-[14px] bg-bad-tint p-4 sm:p-5"
    >
      <h3 id={id} className="t-label text-bad-ink">
        Delete everything in this browser?
      </h3>
      <p id={`${id}-text`} className="t-body mt-1 max-w-[58ch] text-pretty text-ink">
        {what} and your settings are deleted, and you are signed out. This cannot be undone. If you may need
        them, save them as a file first.
      </p>
      <div className="mt-4 flex flex-wrap gap-2.5">
        <Button ref={keep} onClick={onKeep}>
          Keep everything
        </Button>
        <Button
          look="danger"
          onClick={() => {
            deleteEverything();
            void navigate("/", { replace: true });
          }}
        >
          Delete everything
        </Button>
      </div>
    </div>
  );
}
