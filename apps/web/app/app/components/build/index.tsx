import { Check } from "lucide-react";
import { useState } from "react";
import { usePage } from "~/components/studio/desk";
import { ApprovalBar } from "~/components/studio/parts";
import { PhoneSlot } from "~/components/studio/phone";
import { Segmented } from "~/components/ui/bits";
import { Scroll } from "~/components/ui/Scroll";
import { cn } from "~/lib/cn";
import { useStudio } from "~/session/session";
import { ENGINE_LABEL } from "~/session/wording";

/** Step 5: progress in plain words on the left, the code and the phone on the stage. */
export function Side() {
  const build = useStudio((s) => s.build);
  if (!build) return null;
  return (
    <ul className="flex flex-col gap-1">
      {build.tasks.map((t) => (
        <li key={t.id} className="t-body flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className={cn(
              "grid h-[18px] w-[18px] place-items-center rounded-full",
              t.state === "done"
                ? "bg-tone text-on-tone"
                : "shadow-[inset_0_0_0_1.5px_var(--paper-line-strong)]",
            )}
          >
            {t.state === "done" && <Check className="h-3 w-3" strokeWidth={3} />}
          </span>
          <span className={t.state === "waiting" ? "text-ink-faint" : undefined}>{t.title}</span>
        </li>
      ))}
    </ul>
  );
}

export const Dock = () => (
  <ApprovalBar gate="look" label="Approve how it looks" next="Next: the data behind the screens is built." />
);

export function Main() {
  const { narrow } = usePage();
  const build = useStudio((s) => s.build);
  const [view, setView] = useState<"app" | "code">("app");
  const file = build?.files.find((f) => f.path === build.activePath);
  const code = (
    <section
      aria-label="Code"
      className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-[20px] bg-code text-code-ink shadow-[var(--paper-shadow)]"
    >
      <p className="t-small border-b border-code-line px-5 py-3 text-code-soft">
        {file ? `${file.path} · ${ENGINE_LABEL[file.engine]}` : "The first file opens in a moment"}
      </p>
      <Scroll label="The file being written" className="min-h-0 flex-1 overflow-x-auto px-5 py-4">
        <pre className="text-[13px] leading-[1.55]">{file?.text}</pre>
      </Scroll>
    </section>
  );
  if (!build)
    return (
      <div className="flex h-full items-center justify-center p-4">
        <PhoneSlot className="h-[min(620px,92%)]" />
      </div>
    );
  if (narrow)
    return (
      <div className="flex h-full flex-col items-center gap-3 p-3">
        <Segmented
          label="What to look at"
          value={view}
          onChange={setView}
          items={[
            { id: "app", label: "App" },
            { id: "code", label: "Code" },
          ]}
        />
        {view === "app" ? <PhoneSlot className="min-h-0 flex-1" /> : code}
      </div>
    );
  return (
    <div className="flex h-full items-center gap-6 p-4">
      <div className="flex h-full min-w-0 flex-1">{code}</div>
      <PhoneSlot className="h-[min(620px,92%)] shrink-0" />
    </div>
  );
}
