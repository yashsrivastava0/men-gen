import { FileText } from "lucide-react";
import { useState } from "react";
import { Button } from "~/components/ui/Button";
import { Stamp } from "~/components/ui/bits";
import { Modal } from "~/components/ui/Modal";
import { Markdown } from "~/lib/markdown";
import type { PackagePage } from "~/session/package";
import { useSession, useStudio } from "~/session/session";
import { Assumed, Checks, Features, LeftOut, Look, Size } from "./Parts";

/** The page a person approves: readable in two minutes, every line changeable with one touch. */
export function PackageView({ page }: { page: PackagePage }) {
  const approval = useStudio((s) => s.approvals.brief);
  return (
    <article className="mx-auto flex max-w-[720px] flex-col gap-6 px-4 py-5 md:px-8">
      <header>
        <h1 className="t-page text-pretty">{page.title}</h1>
        {page.lines.map((line) => (
          <p key={line} className="t-lead mt-1.5 font-[500] text-pretty text-ink-soft">
            {line}
          </p>
        ))}
        {approval && <Stamp approval={approval} press={false} className="mt-3" />}
        <WholeDocument version={page.version} />
      </header>
      {page.pleaseCheck.length > 0 && <Checks checks={page.pleaseCheck} />}
      <Features page={page} />
      {page.leftOut.length > 0 && <LeftOut items={page.leftOut} />}
      {page.assumed.length > 0 && <Assumed items={page.assumed} />}
      {page.look && <Look look={page.look} />}
      <Size page={page} />
    </article>
  );
}

function WholeDocument({ version }: { version: number }) {
  const session = useSession();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState<{ version: number; markdown: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const show = async () => {
    if (text?.version === version && text.markdown) return setOpen(true);
    setBusy(true);
    const markdown = await session.document(version);
    setText({ version, markdown });
    setBusy(false);
    setOpen(true);
  };
  return (
    <>
      <Button size="sm" look="quiet" busy={busy} className="mt-2 -ml-2.5" onClick={() => void show()}>
        <FileText className="h-4 w-4" aria-hidden="true" /> Open the whole document
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="The whole document"
        className="w-[min(820px,calc(100vw-24px))]"
      >
        {text?.markdown ? (
          <Markdown text={text.markdown} />
        ) : (
          <p role="alert" className="t-body text-ink-soft">
            The document could not be loaded. Please try again.
          </p>
        )}
      </Modal>
    </>
  );
}
