import {
  type Candle,
  type Timeframe,
  bucketTime,
  generateHistoryM1,
  LiveTickGenerator,
} from "./marketSimulator";
import { SYMBOLS, SYMBOL_MAP, type SymbolMeta } from "./symbols";

interface SymbolState {
  meta: SymbolMeta;
  price: number;
  prevPrice: number;
  bid: number;
  ask: number;
  dayOpen: number;
  generator: LiveTickGenerator;
  history?: Candle[]; // M1 — lazy
}

type PriceListener = (s: SymbolState) => void;
type HistoryListener = (symbol: string, lastCandle: Candle) => void;

class MarketStoreImpl {
  private states = new Map<string, SymbolState>();
  private priceListeners = new Map<string, Set<PriceListener>>();
  private historyListeners = new Map<string, Set<HistoryListener>>();
  private started = false;

  constructor() {
    for (const meta of SYMBOLS) {
      this.states.set(meta.symbol, {
        meta,
        price: meta.basePrice,
        prevPrice: meta.basePrice,
        bid: meta.basePrice - meta.spread / 2,
        ask: meta.basePrice + meta.spread / 2,
        dayOpen: meta.basePrice,
        generator: new LiveTickGenerator(meta.basePrice, meta.volatility),
      });
    }
  }

  start() {
    if (this.started || typeof window === "undefined") return;
    this.started = true;
    let last = performance.now();
    const loop = (t: number) => {
      if (t - last >= 200) {
        last = t;
        this.tickAll();
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private tickAll() {
    const now = Math.floor(Date.now() / 1000);
    const curBucket = bucketTime(now, 60);
    for (const state of this.states.values()) {
      const newPrice = state.generator.next();
      state.prevPrice = state.price;
      state.price = newPrice;
      state.bid = newPrice - state.meta.spread / 2;
      state.ask = newPrice + state.meta.spread / 2;

      // Update history if loaded
      if (state.history && state.history.length) {
        const m1 = state.history;
        const lastM1 = m1[m1.length - 1];
        if (curBucket > lastM1.time) {
          const newC: Candle = {
            time: curBucket,
            open: lastM1.close,
            high: newPrice,
            low: newPrice,
            close: newPrice,
            volume: Math.floor(10 + Math.random() * 50),
          };
          m1.push(newC);
          if (m1.length > 12000) m1.shift();
          this.emitHistory(state.meta.symbol, newC);
        } else {
          lastM1.high = Math.max(lastM1.high, newPrice);
          lastM1.low = Math.min(lastM1.low, newPrice);
          lastM1.close = newPrice;
          lastM1.volume += Math.floor(1 + Math.random() * 8);
          this.emitHistory(state.meta.symbol, lastM1);
        }
      }

      const ls = this.priceListeners.get(state.meta.symbol);
      if (ls) ls.forEach((l) => l(state));
    }
    // global listeners (key "*")
    const all = this.priceListeners.get("*");
    if (all) {
      for (const state of this.states.values()) all.forEach((l) => l(state));
    }
  }

  getState(symbol: string): SymbolState | undefined {
    return this.states.get(symbol);
  }

  ensureHistory(symbol: string): Candle[] {
    const st = this.states.get(symbol);
    if (!st) return [];
    if (!st.history) {
      const now = Math.floor(Date.now() / 1000);
      const endTime = bucketTime(now, 60);
      const m1 = generateHistoryM1({
        startPrice: st.meta.basePrice,
        bars: 4000,
        endTime,
        volatility: st.meta.histVolatility,
        drift: st.meta.drift ?? 0,
      });
      st.history = m1;
      // Sync live price/generator to last candle close so chart and watch agree
      const lastClose = m1[m1.length - 1].close;
      st.price = lastClose;
      st.prevPrice = lastClose;
      st.bid = lastClose - st.meta.spread / 2;
      st.ask = lastClose + st.meta.spread / 2;
      st.generator = new LiveTickGenerator(lastClose, st.meta.volatility);
      // Day open = ~24h ago candle
      const dayOpenIdx = Math.max(0, m1.length - 1440);
      st.dayOpen = m1[dayOpenIdx].open;
    }
    return st.history;
  }

  subscribePrice(symbol: string, cb: PriceListener): () => void {
    let set = this.priceListeners.get(symbol);
    if (!set) {
      set = new Set();
      this.priceListeners.set(symbol, set);
    }
    set.add(cb);
    return () => set!.delete(cb);
  }

  subscribeHistory(symbol: string, cb: HistoryListener): () => void {
    let set = this.historyListeners.get(symbol);
    if (!set) {
      set = new Set();
      this.historyListeners.set(symbol, set);
    }
    set.add(cb);
    return () => set!.delete(cb);
  }

  private emitHistory(symbol: string, candle: Candle) {
    const ls = this.historyListeners.get(symbol);
    if (ls) ls.forEach((l) => l(symbol, candle));
  }

  allSymbols(): SymbolMeta[] {
    return SYMBOLS;
  }
}

export const MarketStore = new MarketStoreImpl();
export type { SymbolState };
export { SYMBOL_MAP };
