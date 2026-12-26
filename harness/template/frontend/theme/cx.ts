/** Joins class names and leaves out what is not set: `cx('bg-card', busy && 'opacity-60', className)`. Do not pass two names that set the same thing. */
export type ClassPart = string | false | null | undefined | ClassPart[] | { [name: string]: unknown };

export function cx(...parts: ClassPart[]): string {
  const names: string[] = [];
  for (const part of parts) {
    if (!part) continue;
    if (typeof part === 'string') names.push(part);
    else if (Array.isArray(part)) names.push(cx(...part));
    else for (const [name, on] of Object.entries(part)) if (on) names.push(name);
  }
  return names.filter(Boolean).join(' ');
}
