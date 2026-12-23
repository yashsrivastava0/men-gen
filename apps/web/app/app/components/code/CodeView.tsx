import { Scroll } from "~/components/ui/Scroll";
import { cn } from "~/lib/cn";
import type { CodeLanguage } from "~/session/types";

export interface CodeViewProps {
  path: string;
  language: CodeLanguage;
  text: string;
  /** The file is being written: the end stays in view until the person scrolls away. */
  writing?: boolean;
  className?: string;
}

/** One file, read only. Import it with `lazy`: the editor behind it is large. */
export default function CodeView({ path, text, className }: CodeViewProps) {
  return (
    <Scroll label={path} className={cn("h-full overflow-x-auto bg-code px-5 py-4 text-code-ink", className)}>
      <pre className="text-[13px] leading-[1.55]">{text}</pre>
    </Scroll>
  );
}

/** The language of a file, from its name. */
export function languageOf(path: string): CodeLanguage {
  const end = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
  if (end === "tsx" || end === "jsx") return "tsx";
  if (end === "ts" || end === "js" || end === "mjs") return "ts";
  if (end === "json" || end === "sql" || end === "md") return end;
  return end === "yaml" || end === "yml" ? "yaml" : "text";
}
