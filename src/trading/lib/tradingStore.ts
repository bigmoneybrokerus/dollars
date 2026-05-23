// Local trading store — Phase 1 (in-memory + localStorage persistence).
// Phase 2 will swap persistence to Tradex OS Cloud.
import { MarketStore } from "./marketStore";
import { SYMBOL_MAP } from "./symbols";

export type AccountMode = "DEMO" | "REAL";
export type TradeSide = "BUY" | "SELL";

export interface OpenTrade {
  id: string;
  symbol: string;
  side: TradeSide;
  lots: number;
  amount: number;
  entry: number;
  sl?: number;
  tp?: number;
  openedAt: number; // unix ms
  mode: AccountMode;
}

export interface ClosedTrade extends OpenTrade {
  closedAt: number;
  exit: number;
  pnl: number;
}

function normalizeTrade<T extends OpenTrade>(trade: T): T {
  if (typeof trade.amount === "number") return trade;
  const amount = Math.max(
    0,
    (trade.lots * (trade.entry || 1) * contractSize(trade.symbol)) / LEVERAGE,
  );
  return { ...trade, amount } as T;
}

function normalizeAccountState(parsed: AccountState): AccountState {
  return {
    ...parsed,
    open: parsed.open.map((t) => normalizeTrade(t as OpenTrade)),
    closed: parsed.closed.map((t) => normalizeTrade(t as OpenTrade) as ClosedTrade),
  };
}

export interface AccountState {
  mode: AccountMode;
  balanceDemo: number;
  balanceReal: number;
  open: OpenTrade[];
  closed: ClosedTrade[];
}

const STORAGE_KEY = "tradex_os_mt5_account_v1";
const LEVERAGE = 100;
const DEMO_START = 10_000;

/** Contract size per 1 lot. */
export function contractSize(symbol: string): number {
  const meta = SYMBOL_MAP[symbol];
  if (!meta) return 1;
  if (meta.category === "Forex") return 100_000;
  if (meta.category === "Commodities") {
    if (symbol === "XAUUSD") return 100;
    if (symbol === "XAGUSD") return 5000;
    return 100;
  }
  if (meta.category === "Stocks") return 100;
  if (meta.category === "Indices") return 10;
  return 1; // crypto = 1 unit per lot
}

export function pnlFor(t: OpenTrade, current: number): number {
  const diff = t.side === "BUY" ? current - t.entry : t.entry - current;
  // Raw PnL based on position size implied by `amount` (margin)
  const raw = (diff * t.amount * LEVERAGE) / t.entry;
  // Cap losses to the invested amount (can't lose more than amount)
  return Math.max(raw, -t.amount);
}

export function marginFor(symbol: string, lots: number, price: number): number {
  return (price * lots * contractSize(symbol)) / LEVERAGE;
}

type Listener = (s: AccountState) => void;

function loadInitial(): AccountState {
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem("lov_mt5_account_v1");
      if (raw) {
        const parsed = JSON.parse(raw) as AccountState;
        if (parsed && typeof parsed.balanceDemo === "number") return normalizeAccountState(parsed);
      }
    } catch {
      /* ignore */
    }
  }
  return {
    mode: "DEMO",
    balanceDemo: DEMO_START,
    balanceReal: 0,
    open: [],
    closed: [],
  };
}

class TradingStoreImpl {
  private state: AccountState = loadInitial();
  private listeners = new Set<Listener>();

  constructor() {
    // Monitor market ticks and auto-close trades that have lost their full amount.
    try {
      MarketStore.subscribePrice("*", (s) => {
        // Collect trades for this symbol to check
        for (const t of [...this.state.open]) {
          if (t.symbol !== s.meta.symbol) continue;
          const cur = t.side === "BUY" ? s.ask : s.bid;
          const p = pnlFor(t, cur);
          if (p <= -t.amount + 1e-8) {
            // auto-close — ignore return value
            this.closeTrade(t.id);
          }
        }
      });
    } catch {
      /* ignore subscribe errors */
    }
  }

  get(): AccountState {
    return this.state;
  }

  setMode(mode: AccountMode) {
    this.state = { ...this.state, mode };
    this.persist();
    this.emit();
  }

  resetDemo() {
    this.state = {
      ...this.state,
      balanceDemo: DEMO_START,
      open: this.state.open.filter((t) => t.mode !== "DEMO"),
      closed: this.state.closed.filter((t) => t.mode !== "DEMO"),
    };
    this.persist();
    this.emit();
  }

  deposit(amount: number) {
    if (amount <= 0) return;
    if (this.state.mode === "DEMO") {
      this.state = { ...this.state, balanceDemo: this.state.balanceDemo + amount };
    } else {
      this.state = { ...this.state, balanceReal: this.state.balanceReal + amount };
    }
    this.persist();
    this.emit();
  }

  withdraw(amount: number): boolean {
    if (amount <= 0) return false;
    if (this.state.mode === "DEMO") {
      if (this.state.balanceDemo < amount) return false;
      this.state = { ...this.state, balanceDemo: this.state.balanceDemo - amount };
    } else {
      if (this.state.balanceReal < amount) return false;
      this.state = { ...this.state, balanceReal: this.state.balanceReal - amount };
    }
    this.persist();
    this.emit();
    return true;
  }

  openTrade(args: {
    symbol: string;
    side: TradeSide;
    lots: number;
    amount: number;
    sl?: number;
    tp?: number;
  }): OpenTrade | null {
    const st = MarketStore.getState(args.symbol);
    if (!st) return null;
    // Ensure sufficient funds and deduct the selected trade amount immediately.
    const balanceKey = this.state.mode === "DEMO" ? "balanceDemo" : "balanceReal";
    if (this.state[balanceKey] < args.amount) return null;
    this.state = {
      ...this.state,
      [balanceKey]: this.state[balanceKey] - args.amount,
    } as AccountState;
    this.persist();
    this.emit();
    const entry = args.side === "BUY" ? st.ask : st.bid;
    const trade: OpenTrade = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      symbol: args.symbol,
      side: args.side,
      lots: args.lots,
      amount: args.amount,
      entry,
      sl: args.sl,
      tp: args.tp,
      openedAt: Date.now(),
      mode: this.state.mode,
    };
    this.state = { ...this.state, open: [...this.state.open, trade] };
    this.persist();
    this.emit();
    return trade;
  }

  closeTrade(id: string): ClosedTrade | null {
    const t = this.state.open.find((x) => x.id === id);
    if (!t) return null;
    const st = MarketStore.getState(t.symbol);
    if (!st) return null;
    const exit = t.side === "BUY" ? st.bid : st.ask;
    const pnl = pnlFor(t, exit);
    const closed: ClosedTrade = { ...t, exit, pnl, closedAt: Date.now() };
    const balanceKey = t.mode === "DEMO" ? "balanceDemo" : "balanceReal";
    // Return original amount + pnl. Note: amount was deducted at open.
    const payout = t.amount + pnl;
    this.state = {
      ...this.state,
      [balanceKey]: Math.max(0, this.state[balanceKey] + payout),
      open: this.state.open.filter((x) => x.id !== id),
      closed: [closed, ...this.state.closed].slice(0, 500),
    };
    this.persist();
    this.emit();
    return closed;
  }

  closeAll() {
    for (const t of [...this.state.open]) {
      if (t.mode === this.state.mode) this.closeTrade(t.id);
    }
  }

  subscribe(cb: Listener): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private emit() {
    for (const l of this.listeners) l(this.state);
  }

  private persist() {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      /* ignore */
    }
  }
}

export const TradingStore = new TradingStoreImpl();
export const LEVERAGE_RATIO = LEVERAGE;
