import type { ReactNode } from "react";
import { Link } from "react-router";
import { LogoMark } from "~/components/brand/Logo";
import { cn } from "~/lib/cn";
import { AccountMenu } from "./AccountMenu";
import { SceneControls } from "./SceneControls";

/**
 * The top bar of the projects list and the settings: the same paper bar as on a project's page (StudioBar), so
 * it stays where it is when a project opens.
 */
export function AppTopBar({
  title,
  children,
  className,
}: {
  title: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "paper relative z-30 flex h-[52px] shrink-0 items-center gap-2.5 border-b border-line px-3 md:h-14 md:px-4",
        className,
      )}
    >
      <Link to="/" aria-label="Mobigen home" className="shrink-0 rounded-xl">
        <LogoMark tile className="h-8 w-8" />
      </Link>
      <span className="t-label min-w-0 flex-1 truncate">{title}</span>
      {children}
      <SceneControls lightOnly />
      <AccountMenu className="ring-line-strong hover:ring-ink-faint data-[popup-open]:ring-ink-faint" />
    </header>
  );
}
