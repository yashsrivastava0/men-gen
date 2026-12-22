import { Menu } from "@base-ui/react/menu";
import { Menu as MenuIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { Logo } from "~/components/brand/Logo";
import { cn } from "~/lib/cn";
import { useUi } from "~/state/ui";
import { TimeToggle } from "./TimeToggle";

const LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/#examples", label: "Examples" },
  { href: "/#companies", label: "For companies" },
];

/** True once the page has scrolled a little (the bar then needs a denser tint). */
function useScrolled(threshold = 8): boolean {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > threshold);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [threshold]);
  return scrolled;
}

/**
 * The slim glass menu of the public pages. Over the sky it is clear glass; once the page scrolls,
 * a denser tint fades in under it, so the text of the sections passing beneath never shows
 * through the menu's own words.
 */
export function TopNav({ className }: { className?: string }) {
  const signedIn = useUi((s) => s.signedIn);
  const onSignIn = useLocation().pathname.startsWith("/sign-in");
  const scrolled = useScrolled();
  return (
    <header className={cn("fixed inset-x-0 top-0 z-40 flex justify-center px-3 pt-3 sm:pt-4", className)}>
      <nav
        aria-label="Main"
        data-scrolled={scrolled || undefined}
        className="glass flex h-[52px] w-full max-w-[1080px] items-center gap-2 rounded-full pr-2 pl-4 sm:pl-5"
      >
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 -z-[2] rounded-[inherit] bg-[linear-gradient(180deg,var(--glass-strong),var(--glass-strong-2))] transition-opacity duration-500 ease-[var(--ease-soft)]",
            scrolled ? "opacity-100" : "opacity-0",
          )}
        />
        <Link to="/" className="mr-auto rounded-full" aria-label="Mobigen home">
          <Logo />
        </Link>
        <ul className="hidden items-center gap-1 text-[15px] font-[520] tracking-[-0.01em] md:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                className="rounded-full px-3.5 py-2 text-[var(--glass-text)]/80 transition-colors hover:bg-white/30 hover:text-[var(--glass-text)]"
              >
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="ml-auto flex items-center gap-1 md:ml-3">
          <SectionMenu />
          <TimeToggle />
          {signedIn ? (
            <NavLink
              to="/app"
              className="rounded-full px-4 py-2 text-[15px] font-[600] tracking-[-0.01em] transition-colors hover:bg-white/30"
            >
              My projects
            </NavLink>
          ) : onSignIn ? null : (
            <NavLink
              to="/sign-in"
              className="rounded-full px-4 py-2 text-[15px] font-[600] tracking-[-0.01em] transition-colors hover:bg-white/30"
            >
              Sign in
            </NavLink>
          )}
        </div>
      </nav>
    </header>
  );
}

/** On phones the section links live in a small menu (they do not fit in the bar). */
function SectionMenu() {
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label="Sections"
        className="grid h-9 w-9 place-items-center rounded-full text-[var(--glass-text)] transition-colors hover:bg-white/30 data-[popup-open]:bg-white/35 md:hidden"
      >
        <MenuIcon className="h-[18px] w-[18px]" strokeWidth={1.9} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={10} align="end" className="z-50">
          <Menu.Popup className="glass glass-strong min-w-52 origin-[var(--transform-origin)] rounded-2xl p-1.5 text-[15px] font-[540] transition-[transform,opacity] duration-200 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0">
            {LINKS.map((l) => (
              <Menu.LinkItem
                key={l.href}
                href={l.href}
                closeOnClick
                className="flex rounded-xl px-3.5 py-2.5 outline-none select-none data-[highlighted]:bg-white/45"
              >
                {l.label}
              </Menu.LinkItem>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
