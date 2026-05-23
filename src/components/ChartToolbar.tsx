import { useEffect, useState } from "react";
import type { Timeframe } from "@/lib/marketSimulator";
import { MarketStore } from "@/lib/marketStore";
import { SYMBOL_MAP, formatPrice } from "@/lib/symbols";

const TIMEFRAMES: Timeframe[] = ["M1", "M5", "M15", "M30", "H1", "H4", "D1", "W1", "MN"];

interface Props {
  timeframe: Timeframe;
  onTimeframe: (tf: Timeframe) => void;
  symbol: string;
  showMA: boolean;
  showVolume: boolean;
  onToggleMA: () => void;
  onToggleVolume: () => void;
}

export function ChartToolbar({
  timeframe,
  onTimeframe,
  symbol,
  showMA,
  showVolume,
  onToggleMA,
  onToggleVolume,
}: Props) {
  const [bid, setBid] = useState(0);
  const [ask, setAsk] = useState(0);
  const [dir, setDir] = useState<"up" | "down" | "flat">("flat");
  const [changePct, setChangePct] = useState(0);

  useEffect(() => {
    const st = MarketStore.getState(symbol);
    if (st) {
      setBid(st.bid);
      setAsk(st.ask);
      setChangePct(st.dayOpen ? ((st.price - st.dayOpen) / st.dayOpen) * 100 : 0);
    }
    const unsub = MarketStore.subscribePrice(symbol, (s) => {
      setBid(s.bid);
      setAsk(s.ask);
      setDir(s.price > s.prevPrice ? "up" : s.price < s.prevPrice ? "down" : "flat");
      setChangePct(s.dayOpen ? ((s.price - s.dayOpen) / s.dayOpen) * 100 : 0);
    });
    return unsub;
  }, [symbol]);

  const meta = SYMBOL_MAP[symbol];
  const spread = ask - bid;
  const spreadPts = meta ? spread * Math.pow(10, meta.decimals) : 0;
  const dirCls = dir === "up" ? "text-bull" : dir === "down" ? "text-bear" : "text-foreground";

  return (
    <div className="flex h-12 items-center gap-1 border-b border-border bg-card px-2 text-[12px]">
      <div className="mr-3 flex items-center gap-2 pl-1">
        <div className={`h-2 w-2 rounded-full ${dir === "down" ? "bg-bear" : "bg-bull"}`} />
        <span className="font-mono text-[13px] font-bold text-foreground">{symbol}</span>
        {meta && (
          <span className="hidden text-[10px] text-muted-foreground md:inline">{meta.name}</span>
        )}
      </div>

      <div className="mr-3 hidden items-center gap-3 font-mono text-[11px] sm:flex">
        <div className="flex flex-col leading-tight">
          <span className="text-[9px] uppercase text-muted-foreground">Bid</span>
          <span className={`tabular-nums ${dirCls}`}>{formatPrice(symbol, bid)}</span>
        </div>
        <div className="flex flex-col leading-tight">
          <span className="text-[9px] uppercase text-muted-foreground">Ask</span>
          <span className={`tabular-nums ${dirCls}`}>{formatPrice(symbol, ask)}</span>
        </div>
        <div className="flex flex-col leading-tight">
          <span className="text-[9px] uppercase text-muted-foreground">Spread</span>
          <span className="tabular-nums text-foreground">{spreadPts.toFixed(1)}</span>
        </div>
        <div className="flex flex-col leading-tight">
          <span className="text-[9px] uppercase text-muted-foreground">Chg %</span>
          <span className={`tabular-nums ${changePct >= 0 ? "text-bull" : "text-bear"}`}>
            {changePct >= 0 ? "+" : ""}
            {changePct.toFixed(2)}%
          </span>
        </div>
      </div>

      <div className="flex items-center gap-0.5 rounded border border-border bg-background p-0.5">
        {TIMEFRAMES.map((tf) => (
          <button
            key={tf}
            onClick={() => onTimeframe(tf)}
            className={`rounded px-2 py-1 font-mono text-[11px] transition-colors ${
              timeframe === tf
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}
          >
            {tf}
          </button>
        ))}
      </div>

      <div className="mx-2 h-5 w-px bg-border" />

      <button
        onClick={onToggleMA}
        className={`rounded px-2 py-1 font-mono text-[11px] transition-colors ${
          showMA
            ? "bg-accent text-foreground"
            : "text-muted-foreground hover:bg-accent hover:text-foreground"
        }`}
      >
        MA(20)
      </button>
      <button
        onClick={onToggleVolume}
        className={`rounded px-2 py-1 font-mono text-[11px] transition-colors ${
          showVolume
            ? "bg-accent text-foreground"
            : "text-muted-foreground hover:bg-accent hover:text-foreground"
        }`}
      >
        Volume
      </button>

      <div className="ml-auto flex items-center gap-3 pr-2 font-mono text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-bull" />
          LIVE
        </span>
      </div>
    </div>
  );
}
