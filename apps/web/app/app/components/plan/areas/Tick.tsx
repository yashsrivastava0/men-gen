import { Checkbox } from "@base-ui/react/checkbox";
import { Check } from "lucide-react";
import { cn } from "~/lib/cn";

/** "I have looked at this": a round tick with its words, or only the tick where the words stand beside it. */
export const Tick = ({
  on,
  label,
  of,
  quiet,
  onChange,
}: {
  on: boolean;
  label: string;
  /** What is ticked off, for a screen reader. */
  of: string;
  /** Without the words. */
  quiet?: boolean;
  onChange: (on: boolean) => void;
}) => (
  // biome-ignore lint/a11y/noLabelWithoutControl: the checkbox inside is the control
  <label className="t-small relative z-[1] flex min-h-8 shrink-0 cursor-pointer items-center gap-2 text-ink-soft select-none">
    <Checkbox.Root
      checked={on}
      onCheckedChange={onChange}
      aria-label={`${label}: ${of}`}
      className={cn(
        "grid h-5 w-5 place-items-center rounded-full border-[1.5px] border-line-strong bg-row transition-colors duration-200 focus-visible:rounded-full",
        "after:absolute after:-inset-1.5 after:content-[''] data-[checked]:border-transparent data-[checked]:bg-tone",
      )}
    >
      <Checkbox.Indicator>
        <Check className="h-3.5 w-3.5 text-on-tone" strokeWidth={3} aria-hidden="true" />
      </Checkbox.Indicator>
    </Checkbox.Root>
    {!quiet && label}
  </label>
);
