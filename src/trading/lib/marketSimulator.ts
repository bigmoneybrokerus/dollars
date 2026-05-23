// Market simulator - generates realistic tick data with volatility/trend behavior
export interface Tick {
  time: number; // unix seconds
  price: number;
  volume: number;
}

export interface Candle {
  time: number; // unix seconds (bucket start)
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type Timeframe = "M1" | "M5" | "M15" | "M30" | "H1" | "H4" | "D1" | "W1" | "MN";

export const TIMEFRAME_SECONDS: Record<Timeframe, number> = {
  M1: 60,
  M5: 300,
  M15: 900,
  M30: 1800,
  H1: 3600,
  H4: 14400,
  D1: 86400,
  W1: 604800,
  MN: 2592000, // 30 days approx
};

export function bucketTime(time: number, tfSec: number): number {
  return Math.floor(time / tfSec) * tfSec;
}

// Aggregate M1 candles into a higher timeframe
export function aggregate(m1: Candle[], tf: Timeframe): Candle[] {
  if (tf === "M1") return m1;
  const sec = TIMEFRAME_SECONDS[tf];
  const out: Candle[] = [];
  let cur: Candle | null = null;
  for (const c of m1) {
    const b = bucketTime(c.time, sec);
    if (!cur || cur.time !== b) {
      if (cur) out.push(cur);
      cur = { time: b, open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume };
    } else {
      cur.high = Math.max(cur.high, c.high);
      cur.low = Math.min(cur.low, c.low);
      cur.close = c.close;
      cur.volume += c.volume;
    }
  }
  if (cur) out.push(cur);
  return out;
}

// Generates an initial history of M1 candles ending at "now" using a GBM-ish walk
export function generateHistoryM1(opts: {
  startPrice: number;
  bars: number;
  endTime: number; // unix seconds (aligned to minute)
  volatility?: number; // per-minute std dev fraction
  drift?: number;
}): Candle[] {
  const { startPrice, bars, endTime } = opts;
  const vol = opts.volatility ?? 0.0008;
  const drift = opts.drift ?? 0;
  const candles: Candle[] = [];
  let price = startPrice;
  // Walk backwards in time count; build forward
  const startTime = endTime - (bars - 1) * 60;
  for (let i = 0; i < bars; i++) {
    const t = startTime + i * 60;
    const open = price;
    // simulate ~30 sub-ticks within the minute
    let high = open;
    let low = open;
    let last = open;
    const subTicks = 20;
    for (let s = 0; s < subTicks; s++) {
      const r = (Math.random() * 2 - 1) * vol * open + drift * open;
      last = last + r;
      if (last > high) high = last;
      if (last < low) low = last;
    }
    const close = last;
    const volume = Math.floor(50 + Math.random() * 500);
    candles.push({ time: t, open, high, low, close, volume });
    price = close;
  }
  return candles;
}

// Live tick generator with mild momentum for realism
export class LiveTickGenerator {
  private price: number;
  private momentum = 0;
  private volatility: number;

  constructor(startPrice: number, volatility = 0.0004) {
    this.price = startPrice;
    this.volatility = volatility;
  }

  next(): number {
    // momentum decays; random shock
    this.momentum = this.momentum * 0.92 + (Math.random() * 2 - 1) * this.volatility;
    // occasional larger move
    if (Math.random() < 0.02) {
      this.momentum += (Math.random() * 2 - 1) * this.volatility * 6;
    }
    this.price = Math.max(0.0001, this.price + this.price * this.momentum);
    return this.price;
  }

  current(): number {
    return this.price;
  }
}
