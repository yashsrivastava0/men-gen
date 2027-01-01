/** Sees a worker going round in circles: the same call, the same error, edits that undo each other, no progress (design 5.1). */
import { sha256 } from '../core/index.ts';

const WINDOW = 12;
const CHANGES = new Set(['write', 'edit', 'model_op', 'find_image']);
export type StuckVerdict = { say: string; stop: boolean } | null;

export class Stuck {
  private copy = 0; // rises on each change, so a check after an edit is a new call
  private keys: string[] = [];
  private errors: string[] = [];
  private readonly edits = new Map<string, number>();
  private checks = new Set<string>();
  private idleTurns = 0;
  private moved = false;
  private verdict: StuckVerdict = null;

  record(name: string, input: Record<string, unknown>, text: string, failed: boolean): void {
    const key = sha256(JSON.stringify([name, input, text, this.copy]));
    this.keys = [...this.keys, key].slice(-WINDOW);
    this.judge(this.keys.filter((k) => k === key).length, `You called ${name} with the same arguments and got the same answer again. Do something else.`);
    if (failed) {
      const error = sha256(JSON.stringify([name, text]));
      this.errors = [...this.errors, error].slice(-WINDOW);
      this.judge(this.errors.filter((k) => k === error).length, `${name} gives the same error again and again. Read the file anew and choose another way.`);
      return;
    }
    if (name === 'edit') {
      const parts = ((input['edits'] ?? []) as { oldText?: string; newText?: string }[]).map((e) => [e.oldText ?? '', e.newText ?? ''].sort());
      const pair = JSON.stringify([input['path'], parts]); // an edit and its opposite have the same key
      const times = (this.edits.get(pair) ?? 0) + 1;
      this.edits.set(pair, times);
      this.judge(times, 'Your edits undo each other. Decide on one version and say why in one sentence.');
    }
    if (CHANGES.has(name)) {
      this.copy += 1;
      this.moved = true;
    }
    if (name === 'check' || name === 'try' || name === 'done' || name === 'request') {
      if (!this.checks.has(text)) this.moved = true;
      this.checks.add(text);
    }
  }

  /** once for each finished turn */
  turn(): StuckVerdict {
    this.idleTurns = this.moved ? 0 : this.idleTurns + 1;
    this.moved = false;
    // before the first file four turns of looking round are enough: the task message holds what the work needs
    if (this.copy === 0 && this.idleTurns === 4) this.judge(3, 'Four turns and nothing written yet. Your task message holds what you need: write the files now, all of them in one reply, and then run check. What you are unsure of, check will tell you.');
    if (this.idleTurns === 8) this.judge(3, 'Eight turns without a changed file or a new check result. Write the next file now, or end with `cannot`.');
    if (this.idleTurns >= 16) this.judge(5, 'No progress for 16 turns.');
    const found = this.verdict;
    this.verdict = null;
    return found;
  }

  private judge(times: number, say: string): void {
    if (times >= 5) this.verdict = { say, stop: true };
    else if (times === 3 && !this.verdict) this.verdict = { say, stop: false };
  }
}
