/** Reads what an agent sent without trusting its shape: what is missing or of another kind is not there. */
export type Json = Record<string, unknown>;

const isObject = (x: unknown): x is Json => typeof x === "object" && x !== null && !Array.isArray(x);

export const object = (x: unknown): Json => (isObject(x) ? x : {});
export const rows = (x: unknown): Json[] => (Array.isArray(x) ? x.filter(isObject) : []);
export const text = (x: unknown): string => (typeof x === "string" ? x.trim() : "");
export const texts = (x: unknown): string[] => (Array.isArray(x) ? x.map(text).filter(Boolean) : []);
export const number = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);

/** An agent writes names and lines in small letters now and then; on a page they begin with a capital. */
export const capital = (line: string): string => line.charAt(0).toUpperCase() + line.slice(1);

/** Epoch milliseconds, or the time now when the agent did not say. */
export function time(x: unknown): number {
  const at = Date.parse(text(x));
  return Number.isNaN(at) ? Date.now() : at;
}

/** The agent's own name for what went wrong, in whichever of the two shapes it comes. */
export const codeIn = (answer: unknown): string =>
  text(object(object(answer).error).code) || text(object(answer).code);
