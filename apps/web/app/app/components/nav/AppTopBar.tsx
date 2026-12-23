import { Menu } from "@base-ui/react/menu";
import { LogOut, PanelsTopLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { LogoMark } from "~/components/brand/Logo";
import { cn } from "~/lib/cn";
import { useUi } from "~/state/ui";
import { SceneControls } from "./SceneControls";

/** A menu row: the highlight uses the field token, so text keeps its contrast in every light. */
const MENU_ITEM =
  "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 outline-none data-[highlighted]:bg-[var(--field)]";

/**
 * The top bar of the signed-in area (projects and workspace): the mark, a free slot for the
 * page (project title, stepper), the light picker and the account menu.
 */
export function AppTopBar({ children, className }: { children?: ReactNode; className?: string }) {
  const userName = useUi((s) => s.userName) || "You";
  const signOut = useUi((s) => s.signOut);
  const navigate = useNavigate();
  const initials =
    userName
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "Y";

  return (
    <header className={cn("relative z-30 px-3 pt-3", className)}>
      <div className="glass flex h-14 items-center gap-3 rounded-[20px] pr-2 pl-3">
        <Link to="/" aria-label="Mobigen home" className="rounded-xl">
          <LogoMark className="h-8 w-8" />
        </Link>
        <div className="flex min-w-0 flex-1 items-center gap-3">{children}</div>
        <SceneControls />
        <Menu.Root>
          <Menu.Trigger
            aria-label="Account"
            className="grid h-9 w-9 place-items-center rounded-full bg-[var(--color-navy)] text-[12px] font-[700] text-white ring-2 ring-white/60 transition-[box-shadow,transform] duration-200 hover:ring-white/90 active:scale-95 data-[popup-open]:ring-white/90"
          >
            {initials}
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner sideOffset={10} align="end" className="z-50">
              <Menu.Popup className="glass glass-strong min-w-52 origin-[var(--transform-origin)] rounded-2xl p-1.5 text-[15px] transition-[transform,opacity] duration-200 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0">
                <div className="px-3 pt-2 pb-2.5">
                  <p className="font-[620]">{userName}</p>
                  <p className="text-[13px] text-[var(--ink-faint)]">Example account</p>
                </div>
                <Menu.Item onClick={() => navigate("/app")} className={MENU_ITEM}>
                  <PanelsTopLeft className="h-4 w-4" /> My projects
                </Menu.Item>
                <Menu.Item
                  onClick={() => {
                    signOut();
                    navigate("/");
                  }}
                  className={MENU_ITEM}
                >
                  <LogOut className="h-4 w-4" /> Sign out
                </Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>
    </header>
  );
}
