import { Link, NavLink } from "react-router";
import { Logo } from "~/components/brand/Logo";
import { cn } from "~/lib/cn";
import { useUi } from "~/state/ui";
import { TimeToggle } from "./TimeToggle";

const LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/#examples", label: "Examples" },
  { href: "/#companies", label: "For companies" },
];

/** The slim glass menu of the public pages. */
export function TopNav({ className }: { className?: string }) {
  const signedIn = useUi((s) => s.signedIn);
  return (
    <header className={cn("fixed inset-x-0 top-0 z-40 flex justify-center px-3 pt-3 sm:pt-4", className)}>
      <nav
        aria-label="Main"
        className="glass flex h-[52px] w-full max-w-[1080px] items-center gap-2 rounded-full pr-2 pl-4 sm:pl-5"
      >
        <Link to="/" className="mr-auto rounded-full" aria-label="Mobigen home">
          <Logo />
        </Link>
        <ul className="hidden items-center gap-1 text-[14px] font-[520] md:flex">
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
          <TimeToggle />
          {signedIn ? (
            <NavLink
              to="/app"
              className="rounded-full px-4 py-2 text-[14px] font-[600] transition-colors hover:bg-white/30"
            >
              My projects
            </NavLink>
          ) : (
            <NavLink
              to="/sign-in"
              className="rounded-full px-4 py-2 text-[14px] font-[600] transition-colors hover:bg-white/30"
            >
              Sign in
            </NavLink>
          )}
        </div>
      </nav>
    </header>
  );
}
