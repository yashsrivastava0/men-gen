import type { ReactNode } from "react";
import { Link } from "react-router";
import { LogoMark } from "~/components/brand/Logo";
import { cn } from "~/lib/cn";
import { AccountMenu } from "./AccountMenu";
import { SceneControls } from "./SceneControls";

/** The top bar of the projects list and the settings; a project's page has its own (StudioBar). */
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
    <header className={cn("relative z-30 px-3 pt-3", className)}>
      <div className="glass flex h-14 items-center gap-3 rounded-[20px] pr-2.5 pl-3">
        <Link to="/" aria-label="Mobigen home" className="rounded-xl">
          <LogoMark className="h-8 w-8" />
        </Link>
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="truncate text-[15px] font-[650] tracking-[-0.01em]">{title}</span>
          {children}
        </div>
        <SceneControls />
        <AccountMenu />
      </div>
    </header>
  );
}
