import { type ComponentProps, useState } from 'react';
import { cn } from '../../lib/cn.ts';
import { type ButtonLook, type ButtonSize, buttonClass } from './buttonClass.ts';

export { type ButtonLook, type ButtonSize, buttonClass } from './buttonClass.ts';

/** The website's button. An `onPress` that returns a promise keeps the button busy until it is done. */
export function Button({ look, size = 'sm', className, children, onPress, disabled, ...rest }:
Omit<ComponentProps<'button'>, 'onClick'> & { look?: ButtonLook; size?: ButtonSize; onPress?: () => unknown }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      aria-busy={busy || undefined}
      disabled={disabled || busy}
      className={buttonClass(look, size, cn(busy && 'cursor-progress', className))}
      onClick={async () => {
        const result = onPress?.();
        if (!(result instanceof Promise)) return;
        setBusy(true);
        try {
          await result;
        } finally {
          setBusy(false);
        }
      }}
      {...rest}
    >
      {children}
    </button>
  );
}

/** A button that is only an icon; its name is always there for screen readers and on hover. */
export function IconButton({ label, className, children, ...rest }: ComponentProps<'button'> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn('grid h-7 w-7 shrink-0 place-items-center rounded-full text-ink-soft transition-colors hover:bg-hover hover:text-ink disabled:opacity-45', className)}
      {...rest}
    >
      {children}
    </button>
  );
}

/** A designed empty, loading or error state: what is missing and why, in words. */
export function Empty({ title, children, tone = 'quiet', className }: { title: string; children?: React.ReactNode; tone?: 'quiet' | 'bad' | 'warn'; className?: string }) {
  return (
    <div className={cn('grid h-full place-content-center justify-items-center gap-1.5 p-6 text-center', className)} role={tone === 'bad' ? 'alert' : undefined}>
      <p className={cn('t-label', tone === 'bad' && 'text-bad-ink', tone === 'warn' && 'text-warn-ink')}>{title}</p>
      {children && <div className="t-small max-w-[46ch] text-ink-faint">{children}</div>}
    </div>
  );
}

export const Spinner = ({ label = 'Loading' }: { label?: string }) => (
  <span role="status" aria-label={label} className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent opacity-60" />
);
