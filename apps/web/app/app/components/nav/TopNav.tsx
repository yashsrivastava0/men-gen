import { Menu } from "@base-ui/react/menu";
import { Menu as MenuIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { Logo } from "~/components/brand/Logo";
import { cn } from "~/lib/cn";
import { useUi } from "~/state/ui";
import { SceneControls } from "./SceneControls";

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
 * The menu of the public pages, as in ChatGPT's V3 (#menu): a wide glass pill with the folded-M
 * brand, the section links spread across the middle (Sign in last), then a thin rule and the
 * sun, moon and pause buttons. Sized on V3's 1600 × 900 design on wide windows
 * (app/styles/public.css); on phones the links fold into a small menu. Once the page scrolls a
 * denser tint fades in under it, so the sections passing beneath never show through its words.
 */
export function TopNav({ className }: { className?: string }) {
  const signedIn = useUi((s) => s.signedIn);
  const onSignIn = useLocation().pathname.startsWith("/sign-in");
  const scrolled = useScrolled();
  const account = signedIn ? (
    <NavLink to="/app" className="site-link">
      My projects
    </NavLink>
  ) : onSignIn ? null : (
    <NavLink to="/sign-in" className="site-link">
      Sign in
    </NavLink>
  );
  return (
    <header className={cn("site-menu-wrap", className)}>
      <nav aria-label="Main" data-scrolled={scrolled || undefined} className="site-menu glass">
        <span aria-hidden="true" className="site-menu-tint" />
        <Link to="/" className="site-brand" aria-label="Mobigen home">
          <Logo />
        </Link>
        <ul className="site-links">
          {LINKS.map((l) => (
            <li key={l.href}>
              <a href={l.href} className="site-link">
                {l.label}
              </a>
            </li>
          ))}
          {account && <li>{account}</li>}
        </ul>
        <div className="site-menu-end">
          <SectionMenu />
          <span className="site-account-compact">{account}</span>
          <SceneControls />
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
        className="site-sections grid h-10 w-10 place-items-center rounded-full text-[var(--glass-text)] transition-colors hover:bg-white/20 data-[popup-open]:bg-white/25"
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
                className="flex rounded-xl px-3.5 py-2.5 outline-none select-none data-[highlighted]:bg-white/15"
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
