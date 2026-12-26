/** Holds the worst case of every call in flight, so workers side by side cannot overshoot the budget (design 6.13). */
import type { HarnessConfig, Phase, StateStore } from '../contracts/index.ts';

export class Money {
  private held = 0;
  private warned = false;
  private readonly budget: HarnessConfig['settings']['budget'];
  private readonly state: StateStore;

  constructor(config: HarnessConfig, state: StateStore) {
    this.budget = config.settings.budget;
    this.state = state;
  }

  fits(phase: Phase, amount: number): boolean {
    const { ledger } = this.state;
    return ledger.spent() + this.held + amount <= this.budget.build && ledger.spent({ phase }) + this.held + amount <= this.budget.phase;
  }

  /** nothing is in flight, so waiting cannot make room */
  get settled(): boolean {
    return this.held === 0;
  }

  hold(amount: number): () => void {
    this.held += amount;
    let open = true;
    return () => {
      if (open) this.held -= amount;
      open = false;
    };
  }

  warn(): void {
    const spent = this.state.ledger.spent();
    if (this.warned || spent < this.budget.build * this.budget.warn_at) return;
    this.warned = true;
    this.state.emit('budget.warning', { spent_micro_usd: spent, budget_micro_usd: this.budget.build });
  }
}
