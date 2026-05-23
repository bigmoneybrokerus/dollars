export type MarketCategory = "Forex" | "Crypto" | "Commodities" | "Indices" | "Stocks";

export interface SymbolMeta {
  symbol: string;
  name: string;
  category: MarketCategory;
  basePrice: number;
  /** Per-tick relative volatility (std dev fraction of price). */
  volatility: number;
  /** Per-minute relative volatility for history generation. */
  histVolatility: number;
  /** Decimal places for price display. */
  decimals: number;
  /** Spread in absolute price units (added to bid -> ask). */
  spread: number;
  /** Drift bias per tick (mild trend). */
  drift?: number;
}

export const SYMBOLS: SymbolMeta[] = [
  // Forex — smooth, low vol
  {
    symbol: "EURUSD",
    name: "Euro vs US Dollar",
    category: "Forex",
    basePrice: 1.0825,
    volatility: 0.00018,
    histVolatility: 0.0006,
    decimals: 5,
    spread: 0.00012,
  },
  {
    symbol: "GBPUSD",
    name: "Pound vs US Dollar",
    category: "Forex",
    basePrice: 1.271,
    volatility: 0.00022,
    histVolatility: 0.0007,
    decimals: 5,
    spread: 0.00015,
  },
  {
    symbol: "USDJPY",
    name: "US Dollar vs Yen",
    category: "Forex",
    basePrice: 152.45,
    volatility: 0.0002,
    histVolatility: 0.0006,
    decimals: 3,
    spread: 0.018,
  },
  {
    symbol: "AUDUSD",
    name: "Aussie vs US Dollar",
    category: "Forex",
    basePrice: 0.6585,
    volatility: 0.00024,
    histVolatility: 0.0008,
    decimals: 5,
    spread: 0.00014,
  },
  {
    symbol: "USDCAD",
    name: "US Dollar vs Loonie",
    category: "Forex",
    basePrice: 1.3625,
    volatility: 0.0002,
    histVolatility: 0.0006,
    decimals: 5,
    spread: 0.00016,
  },
  {
    symbol: "USDCHF",
    name: "US Dollar vs Franc",
    category: "Forex",
    basePrice: 0.8845,
    volatility: 0.00018,
    histVolatility: 0.0006,
    decimals: 5,
    spread: 0.00015,
  },
  {
    symbol: "NZDUSD",
    name: "Kiwi vs US Dollar",
    category: "Forex",
    basePrice: 0.6035,
    volatility: 0.00026,
    histVolatility: 0.0008,
    decimals: 5,
    spread: 0.00018,
  },
  {
    symbol: "EURGBP",
    name: "Euro vs Pound",
    category: "Forex",
    basePrice: 0.852,
    volatility: 0.00016,
    histVolatility: 0.0005,
    decimals: 5,
    spread: 0.00018,
  },
  {
    symbol: "EURJPY",
    name: "Euro vs Yen",
    category: "Forex",
    basePrice: 165.1,
    volatility: 0.00022,
    histVolatility: 0.0007,
    decimals: 3,
    spread: 0.02,
  },
  {
    symbol: "GBPJPY",
    name: "Pound vs Yen",
    category: "Forex",
    basePrice: 193.85,
    volatility: 0.00028,
    histVolatility: 0.0009,
    decimals: 3,
    spread: 0.025,
  },

  // Crypto — aggressive
  {
    symbol: "BTCUSD",
    name: "Bitcoin",
    category: "Crypto",
    basePrice: 67250,
    volatility: 0.0009,
    histVolatility: 0.0035,
    decimals: 1,
    spread: 6.5,
  },
  {
    symbol: "ETHUSD",
    name: "Ethereum",
    category: "Crypto",
    basePrice: 3520,
    volatility: 0.0011,
    histVolatility: 0.0042,
    decimals: 2,
    spread: 0.85,
  },
  {
    symbol: "SOLUSD",
    name: "Solana",
    category: "Crypto",
    basePrice: 168.4,
    volatility: 0.0014,
    histVolatility: 0.0055,
    decimals: 2,
    spread: 0.12,
  },
  {
    symbol: "XRPUSD",
    name: "Ripple",
    category: "Crypto",
    basePrice: 0.5285,
    volatility: 0.0013,
    histVolatility: 0.005,
    decimals: 4,
    spread: 0.0008,
  },
  {
    symbol: "DOGEUSD",
    name: "Dogecoin",
    category: "Crypto",
    basePrice: 0.162,
    volatility: 0.0018,
    histVolatility: 0.007,
    decimals: 5,
    spread: 0.0004,
  },
  {
    symbol: "BNBUSD",
    name: "BNB",
    category: "Crypto",
    basePrice: 605.2,
    volatility: 0.001,
    histVolatility: 0.004,
    decimals: 2,
    spread: 0.42,
  },

  // Commodities
  {
    symbol: "XAUUSD",
    name: "Gold",
    category: "Commodities",
    basePrice: 2378.5,
    volatility: 0.00028,
    histVolatility: 0.0011,
    decimals: 2,
    spread: 0.32,
  },
  {
    symbol: "XAGUSD",
    name: "Silver",
    category: "Commodities",
    basePrice: 28.45,
    volatility: 0.00055,
    histVolatility: 0.0022,
    decimals: 3,
    spread: 0.018,
  },
  {
    symbol: "USOIL",
    name: "WTI Crude Oil",
    category: "Commodities",
    basePrice: 78.62,
    volatility: 0.0005,
    histVolatility: 0.0019,
    decimals: 2,
    spread: 0.04,
  },
  {
    symbol: "UKOIL",
    name: "Brent Crude Oil",
    category: "Commodities",
    basePrice: 82.45,
    volatility: 0.00048,
    histVolatility: 0.0018,
    decimals: 2,
    spread: 0.05,
  },
  {
    symbol: "NATGAS",
    name: "Natural Gas",
    category: "Commodities",
    basePrice: 2.185,
    volatility: 0.0008,
    histVolatility: 0.003,
    decimals: 3,
    spread: 0.005,
  },

  // Indices
  {
    symbol: "NAS100",
    name: "Nasdaq 100",
    category: "Indices",
    basePrice: 18450,
    volatility: 0.00035,
    histVolatility: 0.0014,
    decimals: 1,
    spread: 1.5,
  },
  {
    symbol: "SPX500",
    name: "S&P 500",
    category: "Indices",
    basePrice: 5285,
    volatility: 0.00028,
    histVolatility: 0.0011,
    decimals: 1,
    spread: 0.6,
  },
  {
    symbol: "US30",
    name: "Dow Jones 30",
    category: "Indices",
    basePrice: 39120,
    volatility: 0.00026,
    histVolatility: 0.001,
    decimals: 1,
    spread: 2.0,
  },
  {
    symbol: "GER40",
    name: "DAX 40",
    category: "Indices",
    basePrice: 18620,
    volatility: 0.00032,
    histVolatility: 0.0012,
    decimals: 1,
    spread: 1.8,
  },
  {
    symbol: "UK100",
    name: "FTSE 100",
    category: "Indices",
    basePrice: 8125,
    volatility: 0.00026,
    histVolatility: 0.001,
    decimals: 1,
    spread: 1.2,
  },

  // Stocks
  {
    symbol: "AAPL",
    name: "Apple Inc.",
    category: "Stocks",
    basePrice: 188.45,
    volatility: 0.00045,
    histVolatility: 0.0018,
    decimals: 2,
    spread: 0.05,
  },
  {
    symbol: "TSLA",
    name: "Tesla Inc.",
    category: "Stocks",
    basePrice: 215.3,
    volatility: 0.0009,
    histVolatility: 0.0035,
    decimals: 2,
    spread: 0.1,
  },
  {
    symbol: "NVDA",
    name: "NVIDIA Corp.",
    category: "Stocks",
    basePrice: 905.2,
    volatility: 0.00075,
    histVolatility: 0.0028,
    decimals: 2,
    spread: 0.18,
  },
  {
    symbol: "META",
    name: "Meta Platforms",
    category: "Stocks",
    basePrice: 482.6,
    volatility: 0.00055,
    histVolatility: 0.002,
    decimals: 2,
    spread: 0.12,
  },
  {
    symbol: "AMZN",
    name: "Amazon.com",
    category: "Stocks",
    basePrice: 184.2,
    volatility: 0.00045,
    histVolatility: 0.0017,
    decimals: 2,
    spread: 0.06,
  },
  {
    symbol: "MSFT",
    name: "Microsoft Corp.",
    category: "Stocks",
    basePrice: 425.8,
    volatility: 0.0004,
    histVolatility: 0.0015,
    decimals: 2,
    spread: 0.08,
  },
];

export const SYMBOL_MAP: Record<string, SymbolMeta> = Object.fromEntries(
  SYMBOLS.map((s) => [s.symbol, s]),
);

export const CATEGORIES: MarketCategory[] = ["Forex", "Crypto", "Commodities", "Indices", "Stocks"];

export function formatPrice(symbol: string, price: number): string {
  const meta = SYMBOL_MAP[symbol];
  return price.toFixed(meta?.decimals ?? 2);
}
