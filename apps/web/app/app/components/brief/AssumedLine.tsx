import { Check } from "lucide-react";
import { Button } from "~/components/ui/Button";
import { useSend } from "~/session/session";
import type { Assumption } from "~/session/types";
import { sourceOf } from "./brief";
import { Line } from "./Line";

/** Something we decided for them, as a line of the document, with what they said about it. */
export function AssumedLine({
  a,
  editable,
  onAsk,
}: {
  a: Assumption;
  editable: boolean;
  onAsk?: (words: string) => void;
}) {
  const send = useSend();
  const source = sourceOf(a);
  const own = source === "you";
  const text = own && a.value ? a.value : a.text;
  return (
    <Line
      id={`line-${a.id}`}
      name={`assumed:${a.id}`}
      called={text}
      label={
        a.decision === "keep" ? (
          <span className="flex items-center gap-1.5">
            <Check className="h-4 w-4 text-ok-ink" strokeWidth={2.4} aria-hidden="true" /> Kept
          </span>
        ) : own ? (
          "Changed"
        ) : (
          <span className="text-ink-faint">Not checked</span>
        )
      }
      value={text}
      source={source}
      note={own ? undefined : a.why}
      origin={{
        text: own
          ? `You changed this. We had assumed: ${a.text}`
          : a.effect
            ? `If it is wrong: ${a.effect}`
            : "We decided this for you. Change it if it does not fit.",
      }}
      more={
        editable &&
        !a.decision && (
          <Button
            size="sm"
            look="tone"
            className="max-md:h-11"
            onClick={() => void send({ type: "decide_assumption", id: a.id, decision: "keep" })}
          >
            Keep
          </Button>
        )
      }
      onSave={
        editable
          ? (value) => send({ type: "decide_assumption", id: a.id, decision: "change", value })
          : undefined
      }
      onAsk={onAsk}
    />
  );
}
