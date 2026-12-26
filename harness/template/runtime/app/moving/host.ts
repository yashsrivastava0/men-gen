/**
 * What moving, words, phone and messages need from the rest of the runtime. The shell fills it in once at
 * start (shell/seam.ts), so these folders never import the client or the state and no import runs in a circle.
 */
export interface Person { id: string; role: string | null }

export interface Host {
  log(event: string, data?: Record<string, unknown>): void;
  now(): string; // moment of the app clock, UTC text
  today(): string; // plain date in the phone's zone
  after(ms: number, fn: () => void): () => void; // a timer on the app clock; returns its stop
  person(): Person | null;
  shared(): Record<string, unknown>; // the shared values, for gate and link rules
}

const plain: Host = {
  log: () => undefined,
  now: () => new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
  today: () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },
  after: (ms, fn) => {
    const t = setTimeout(fn, ms);
    return () => clearTimeout(t);
  },
  person: () => null,
  shared: () => ({}),
};

export const host: Host = { ...plain };
export function connectHost(parts: Partial<Host>): void {
  Object.assign(host, parts);
}
