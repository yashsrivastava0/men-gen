import { useEffect, useState } from "react";
import { Busy, Button } from "~/components/ui/Button";
import { Modal } from "~/components/ui/Modal";
import { cn } from "~/lib/cn";
import { type Block, blocks, type Span } from "~/lib/markdown";
import { useSession } from "~/session/session";

/** The whole package in words, to read; everything in it is text, never markup of its own. */
export function LongDocument({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [tries, setTries] = useState(0);
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="The full document"
      className="w-[min(760px,calc(100vw-16px))]"
    >
      {/* a new key asks again */}
      <Fetched key={tries} onRetry={() => setTries((n) => n + 1)} />
    </Modal>
  );
}

function Fetched({ onRetry }: { onRetry: () => void }) {
  const session = useSession();
  const [markdown, setMarkdown] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let here = true;
    void session.document().then((text) => here && setMarkdown(text));
    return () => {
      here = false;
    };
  }, [session]);
  if (markdown === undefined)
    return (
      <p className="t-body flex items-center gap-2 text-ink-soft" role="status">
        <Busy /> Getting it
      </p>
    );
  if (markdown === null)
    return (
      <div className="t-body text-ink-soft">
        <p>It could not be loaded.</p>
        <Button look="tone" size="sm" className="mt-2" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  return <Markdown text={markdown} />;
}

const Words = ({ spans }: { spans: Span[] }) =>
  spans.map((s, i) =>
    s.bold ? (
      <strong key={i}>{s.text}</strong>
    ) : s.italic ? (
      <em key={i}>{s.text}</em>
    ) : s.code ? (
      <code key={i} className="rounded bg-sunk px-1 text-[0.92em]">
        {s.text}
      </code>
    ) : (
      <span key={i}>{s.text}</span>
    ),
  );

const HEAD = {
  1: "t-head mt-2",
  2: "t-lead mt-6",
  3: "t-label mt-4",
  4: "t-mark mt-3 text-ink-soft",
} as const;

function One({ block }: { block: Block }) {
  switch (block.kind) {
    case "heading": {
      // under the dialog's own title
      const Heading = `h${Math.min(6, block.level + 2)}` as "h3" | "h4" | "h5" | "h6";
      return (
        <Heading className={HEAD[block.level]}>
          <Words spans={block.spans} />
        </Heading>
      );
    }
    case "text":
      return (
        <p className="t-body mt-2 text-pretty">
          <Words spans={block.spans} />
        </p>
      );
    case "list": {
      const List = block.ordered ? "ol" : "ul";
      return (
        <List className={cn("t-body mt-2 space-y-1 pl-5", block.ordered ? "list-decimal" : "list-disc")}>
          {block.items.map((item, i) => (
            <li key={i} style={{ marginLeft: `${item.depth * 1.2}em` }}>
              <Words spans={item.spans} />
            </li>
          ))}
        </List>
      );
    }
    case "table":
      return (
        <div className="scrollbar-soft mt-3 overflow-x-auto">
          <table className="t-small w-full border-collapse text-left">
            <thead>
              <tr>
                {block.head.map((cell, i) => (
                  <th key={i} className="border-b border-line-strong py-1 pr-3 font-[650]">
                    <Words spans={cell} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j} className="border-b border-line py-1 pr-3 align-top">
                      <Words spans={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "code":
      return <pre className="t-small mt-2 overflow-x-auto rounded-[10px] bg-sunk p-3">{block.text}</pre>;
    case "rule":
      return <hr className="mt-4 border-line" />;
  }
}

export const Markdown = ({ text }: { text: string }) => (
  <div className="break-words">
    {blocks(text).map((block, i) => (
      <One key={i} block={block} />
    ))}
  </div>
);
