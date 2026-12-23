import { Link2 } from "lucide-react";
import { type FormEvent, useId, useState } from "react";
import { Button } from "~/components/ui/Button";

/** A web address for our agents to read. "studio.com" is fine; we add the https. */
export function LinkForm({
  label = "A web page to read, such as your current site",
  onAdd,
}: {
  label?: string;
  onAdd: (url: string) => void;
}) {
  const [text, setText] = useState("");
  const [wrong, setWrong] = useState(false);
  const id = useId();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const url = asUrl(text);
    if (!url) return setWrong(true);
    setText("");
    onAdd(url);
  };
  return (
    <form
      onSubmit={submit}
      className="group-data-[density=dense]/q:min-w-[190px] group-data-[density=dense]/q:flex-1"
    >
      <label htmlFor={id} className="t-small text-ink-soft group-data-[density=dense]/q:sr-only">
        {label}
      </label>
      <div className="mt-1.5 flex gap-2 group-data-[density=dense]/q:mt-0">
        <input
          id={id}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setWrong(false);
          }}
          inputMode="url"
          autoComplete="url"
          placeholder="yoursite.com"
          aria-invalid={wrong || undefined}
          className="field-box t-body h-9 min-w-0 flex-1 rounded-[10px] px-2.5 outline-none placeholder:text-ink-faint"
        />
        <Button type="submit" size="sm" look="tone" disabled={!text.trim()}>
          <Link2 className="h-4 w-4" /> Add
        </Button>
      </div>
      {wrong && (
        <p role="alert" className="t-small mt-1.5 text-bad-ink">
          That does not look like a web address.
        </p>
      )}
    </form>
  );
}

function asUrl(text: string): string | null {
  const raw = text.trim();
  if (!raw || /\s/.test(raw)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return url.hostname.includes(".") ? url.href : null;
  } catch {
    return null;
  }
}

/** "https://www.yoursite.com/menu" → "yoursite.com/menu". */
export const linkName = (url: string): string =>
  url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "") || url;
