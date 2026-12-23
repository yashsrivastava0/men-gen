import { BriefcaseBusiness, Building2, CircleCheck, Info, Mail, UserRound } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type FormEvent, type ReactNode, useId, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { cn } from "~/lib/cn";
import { useUi, useUiReady } from "~/state/ui";
import { isEmail, nameFromEmail, safeNext } from "./signin";

export interface SignInPanelProps {
  /** Where to go after signing in: an in-app path (pass it through safeNext first). */
  next: string;
  /** "page": the card on /sign-in. "dialog": inside SignInDialog, over another page. */
  variant?: "page" | "dialog";
  /**
   * Draws the heading. The dialog passes its Dialog.Title so the popup is named by it; the page
   * uses an h1.
   */
  renderTitle?: (props: { id: string; className: string; children: ReactNode }) => ReactNode;
  /** Called after the example sign-in, before moving on (the dialog closes itself here). */
  onSignedIn?: () => void;
  /**
   * Where to go, decided at the moment of signing in (for example a project made from the typed
   * idea, so the next page already holds the phone the homepage's phone glides into). Kept
   * inside the site like `next`, which it replaces.
   */
  resolveNext?: () => string;
  className?: string;
}

const PROVIDERS = [
  { id: "google", label: "Continue with Google", icon: UserRound },
  { id: "microsoft", label: "Continue with Microsoft", icon: BriefcaseBusiness },
  { id: "sso", label: "Continue with company SSO", icon: Building2 },
] as const;

/**
 * The example sign-in: three calm provider buttons and an email field, no password. Any choice
 * signs in this browser only (`useUi().signIn`) and goes on to `next`. The idea typed on the
 * homepage is shown at the top so the person sees it survives.
 */
export function SignInPanel({
  next,
  variant = "page",
  renderTitle,
  onSignedIn,
  resolveNext,
  className,
}: SignInPanelProps) {
  const navigate = useNavigate();
  const ready = useUiReady();
  const draft = useUi((s) => s.draftIdea).trim();
  const signIn = useUi((s) => s.signIn);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const emailRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const emailId = useId();
  const errorId = useId();
  const noteId = useId();
  const showDraft = ready && draft.length > 0;

  const finish = (name: string) => {
    signIn(name);
    const to = resolveNext ? safeNext(resolveNext(), next) : next;
    onSignedIn?.();
    // back where they already are (the sign-in ended while they worked): Back must not lead here again
    const stay = to === window.location.pathname + window.location.search;
    navigate(to, { replace: variant === "page" || stay });
  };

  const withProvider = () => finish(isEmail(email) ? nameFromEmail(email) : "You");

  const withEmail = (e: FormEvent) => {
    e.preventDefault();
    if (!isEmail(email)) {
      setError(
        email.trim() ? "That doesn't look like an email address." : "Enter your email address to continue.",
      );
      emailRef.current?.focus();
      return;
    }
    finish(nameFromEmail(email));
  };

  const title = showDraft ? "Sign in to build your app" : "Sign in to Mobigen";
  // in the dialog the close button sits at the end of the title's line
  const titleClass = cn(
    "text-[22px] leading-[1.2] font-[690] tracking-[-0.025em] text-balance sm:text-[28px] sm:leading-[1.15] sm:tracking-[-0.03em]",
    variant === "dialog" && "pr-10",
  );

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        // over the homepage it is one of V3's dialogs (light paper by day); on its own page, glass
        variant === "dialog" ? "dialog-surface" : "glass glass-sheet rounded-[var(--radius-glass)]",
        "w-full p-6 sm:p-8 [@media(max-height:760px)]:sm:p-6",
        className,
      )}
    >
      {renderTitle ? (
        renderTitle({ id: titleId, className: titleClass, children: title })
      ) : (
        <h1 id={titleId} className={titleClass}>
          {title}
        </h1>
      )}
      <p className="mt-2 text-[15px] leading-[1.5] text-[var(--ink-soft)] [@media(max-height:760px)]:mt-1">
        {showDraft
          ? "Next, a few questions about it in your workspace."
          : "Pick up your projects where you left them."}
      </p>

      <AnimatePresence initial={false}>
        {showDraft && (
          <motion.div
            key="draft"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="mt-5 rounded-[var(--radius-card)] border border-[var(--hairline)] bg-[var(--field)] px-4 py-3.5 [@media(max-height:760px)]:mt-3.5 [@media(max-height:760px)]:py-2.5">
              <p className="flex items-center gap-1.5 text-[13px] font-[640] text-[var(--ink)]">
                <CircleCheck
                  className="h-4 w-4 text-[var(--color-ok)]"
                  strokeWidth={2.2}
                  aria-hidden="true"
                />
                Your idea is saved
              </p>
              <p className="mt-1.5 line-clamp-3 text-[15px] leading-[1.45] font-[480] break-words text-[var(--ink)] [@media(max-height:760px)]:mt-1 [@media(max-height:760px)]:line-clamp-2">
                {draft}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-6 flex flex-col gap-2.5 [@media(max-height:760px)]:mt-4 [@media(max-height:760px)]:gap-1.5">
        {PROVIDERS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={withProvider}
            aria-describedby={noteId}
            className="relative flex min-h-12 [@media(max-height:760px)]:min-h-11 w-full items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--field)] py-2.5 pr-5 pl-12 text-[15px] leading-tight font-[590] tracking-[-0.01em] text-[var(--ink)] transition-[background-color,transform,box-shadow] duration-200 ease-[var(--ease-glide)] hover:bg-[var(--glass-strong)] hover:shadow-[0_6px_18px_-10px_var(--glass-shade)] active:scale-[0.99]"
          >
            <Icon
              className="absolute left-4 h-[19px] w-[19px] text-[var(--ink-soft)]"
              strokeWidth={1.9}
              aria-hidden="true"
            />
            {label}
          </button>
        ))}
      </div>

      <div
        className="my-5 flex items-center gap-3 [@media(max-height:760px)]:my-3 text-[13px] font-[560] text-[var(--ink-soft)]"
        aria-hidden="true"
      >
        <span className="h-px flex-1 bg-[var(--hairline)]" />
        or
        <span className="h-px flex-1 bg-[var(--hairline)]" />
      </div>

      <form
        onSubmit={withEmail}
        noValidate
        className="flex flex-col gap-2.5 [@media(max-height:760px)]:gap-2"
      >
        <label
          htmlFor={emailId}
          className="text-[13px] font-[600] text-[var(--ink)] [@media(max-height:760px)]:sr-only"
        >
          Email
        </label>
        <div className="relative">
          <Mail
            className="pointer-events-none absolute top-1/2 left-4 h-[18px] w-[18px] -translate-y-1/2 text-[var(--ink-soft)]"
            strokeWidth={1.9}
            aria-hidden="true"
          />
          <input
            ref={emailRef}
            id={emailId}
            type="email"
            inputMode="email"
            autoComplete="email"
            spellCheck={false}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError("");
            }}
            placeholder="name@company.com"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${errorId} ${noteId}` : noteId}
            className="h-12 [@media(max-height:760px)]:h-11 w-full rounded-full border border-[var(--hairline)] bg-[var(--field)] pr-5 pl-11 text-[16px] font-[480] text-[var(--ink)] outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-[var(--ink-soft)] focus:border-[var(--color-sky)] focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--color-sky)_22%,transparent)] aria-[invalid]:border-[var(--color-coral-strong)]"
          />
        </div>
        {error && (
          <p id={errorId} role="alert" className="pl-4 text-[13px] font-[560] text-[var(--ink)]">
            {error}
          </p>
        )}
        <button
          type="submit"
          className="btn-coral mt-1 h-12 [@media(max-height:760px)]:h-11 w-full rounded-full text-[15px] font-[640] tracking-[-0.01em]"
        >
          Continue
        </button>
      </form>

      <div className="mt-5 border-t border-[var(--hairline)] pt-4 text-center [@media(max-height:760px)]:mt-3.5 [@media(max-height:760px)]:pt-2.5">
        <p id={noteId} className="text-[13px] leading-[1.45] font-[540] text-balance text-[var(--ink-soft)]">
          {/* inline, so it stays with the first word when the line wraps */}
          <Info
            className="mr-1.5 inline-block h-[15px] w-[15px] align-[-3px]"
            strokeWidth={2.1}
            aria-hidden="true"
          />
          Example sign-in: no account is created in this demo.
        </p>
        <p className="mt-1 text-[13px] leading-[1.45] text-balance text-[var(--ink-soft)]">
          By continuing you agree to the{" "}
          <a
            href="#terms"
            className="underline decoration-[var(--ink-faint)] underline-offset-2 hover:text-[var(--ink)]"
          >
            Terms
          </a>{" "}
          and{" "}
          <a
            href="#privacy"
            className="underline decoration-[var(--ink-faint)] underline-offset-2 hover:text-[var(--ink)]"
          >
            Privacy notice
          </a>
          .
        </p>
      </div>
    </section>
  );
}
