import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { toast } from "sonner";
import { MarketStore } from "@/lib/marketStore";
import { SYMBOL_MAP, formatPrice } from "@/lib/symbols";
import { TradingStore, contractSize, marginFor, LEVERAGE_RATIO } from "@/lib/tradingStore";
import { useAccount } from "@/hooks/useAccount";
import { CURRENCY_SYMBOL } from "@/lib/format";

interface Props {
  symbol: string;
  onSubmitted?: () => void;
}

/**
 * Shared order-entry content used by both the desktop side panel
 * and the mobile bottom sheet. Layout is fluid (no fixed width).
 */
export function TradePanelContent({ symbol, onSubmitted }: Props) {
  const acc = useAccount();
  const [lots, setLots] = useState(0.1);
  const [tradeAmount, setTradeAmount] = useState(25);
  const [sl, setSl] = useState<string>("");
  const [tp, setTp] = useState<string>("");
  const [bid, setBid] = useState(0);
  const [ask, setAsk] = useState(0);

  useEffect(() => {
    const st = MarketStore.getState(symbol);
    if (st) {
      setBid(st.bid);
      setAsk(st.ask);
    }
    return MarketStore.subscribePrice(symbol, (s) => {
      setBid(s.bid);
      setAsk(s.ask);
    });
  }, [symbol]);

  const meta = SYMBOL_MAP[symbol];
  const spreadPts = meta ? (ask - bid) * Math.pow(10, meta.decimals) : 0;
  const mid = (ask + bid) / 2 || 1;
  const contract = contractSize(symbol);
  const amountToLots = (amount: number) =>
    Math.max(0.01, Number(((amount * LEVERAGE_RATIO) / (mid * contract)).toFixed(2)));
  const lotsToAmount = (lotsValue: number) =>
    Number(((lotsValue * mid * contract) / LEVERAGE_RATIO).toFixed(2));

  useEffect(() => {
    if (!mid) return;
    setLots(amountToLots(tradeAmount));
  }, [tradeAmount, mid]);

  const updateTradeAmount = (nextAmount: number) => {
    const amount = Math.max(1, Number(nextAmount) || 1);
    setTradeAmount(amount);
    if (mid) {
      setLots(amountToLots(amount));
    }
  };

  const updateLots = (nextLots: number) => {
    const lotsValue = Math.max(0.01, Number(nextLots) || 0.01);
    setLots(lotsValue);
    if (mid) {
      setTradeAmount(lotsToAmount(lotsValue));
    }
  };

  const margin = tradeAmount;
  const pipValue = Math.pow(10, -(meta?.decimals ?? 2)) * lots * contract;

  const balance = acc.mode === "DEMO" ? acc.balanceDemo : acc.balanceReal;
  const canTrade = tradeAmount > 0 && tradeAmount <= balance && lots > 0;

  const submit = (side: "BUY" | "SELL") => {
    if (!canTrade) {
      toast.error("Insufficient margin");
      return;
    }
    const slNum = sl ? Number(sl) : undefined;
    const tpNum = tp ? Number(tp) : undefined;
    const t = TradingStore.openTrade({
      symbol,
      side,
      lots,
      amount: tradeAmount,
      sl: slNum,
      tp: tpNum,
    });
    if (t) {
      toast.success(
        `${side} ${symbol} · ${CURRENCY_SYMBOL} ${tradeAmount.toFixed(2)} @ ${formatPrice(symbol, t.entry)}`,
        {
          description: `Margin ${CURRENCY_SYMBOL} ${margin.toFixed(2)} · ${acc.mode}`,
        },
      );
    }
    setSl("");
    setTp("");
    onSubmitted?.();
  };

  const lotSteps = [0.01, 0.1, 0.5, 1, 2, 5];

  return (
    <div className="flex h-full w-full flex-col font-mono text-[11px]">
      <div className="border-b border-border px-3 py-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            New Order
          </span>
          <span className="rounded bg-accent px-1.5 py-0.5 text-[9px] text-muted-foreground">
            1:{LEVERAGE_RATIO}
          </span>
        </div>
        <div className="mt-1 text-[12px] font-bold text-foreground">{symbol}</div>
      </div>

      {/* Live bid/ask */}
      <div className="grid grid-cols-2 gap-px bg-border p-px">
        <div className="flex flex-col items-center bg-card py-2 text-[10px] uppercase text-muted-foreground">
          <span>SELL · BID</span>
          <span className="mt-1 text-[16px] font-bold tabular-nums text-bear">
            {formatPrice(symbol, bid)}
          </span>
        </div>
        <div className="flex flex-col items-center bg-card py-2 text-[10px] uppercase text-muted-foreground">
          <span>BUY · ASK</span>
          <span className="mt-1 text-[16px] font-bold tabular-nums text-bull">
            {formatPrice(symbol, ask)}
          </span>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {/* Lot size */}
        <div className="space-y-1">
          <label className="text-[10px] uppercase text-muted-foreground">Volume (lots)</label>
          <div className="flex items-center gap-1">
            <button
              onClick={() => updateLots(lots - 0.01)}
              className="h-9 w-9 rounded border border-border bg-background text-foreground hover:bg-accent sm:h-7 sm:w-7"
            >
              −
            </button>
            <input
              type="number"
              step={0.01}
              min={0.01}
              value={lots}
              onChange={(e) => updateLots(Number(e.target.value) || 0.01)}
              className="h-9 min-w-0 flex-1 rounded border border-border bg-background px-2 text-center tabular-nums outline-none focus:border-primary sm:h-7"
            />
            <button
              onClick={() => updateLots(lots + 0.01)}
              className="h-9 w-9 rounded border border-border bg-background text-foreground hover:bg-accent sm:h-7 sm:w-7"
            >
              +
            </button>
          </div>
          <div className="flex flex-wrap gap-1 pt-1">
            {lotSteps.map((v) => (
              <button
                key={v}
                onClick={() => updateLots(v)}
                className={`rounded px-2 py-1 text-[10px] transition-colors sm:px-1.5 sm:py-0.5 ${
                  lots === v
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] uppercase text-muted-foreground">
            Trade Amount ({CURRENCY_SYMBOL})
          </label>
          <div className="flex items-center gap-1">
            <button
              onClick={() => updateTradeAmount(tradeAmount - 1)}
              className="h-9 w-9 rounded border border-border bg-background text-foreground hover:bg-accent sm:h-7 sm:w-7"
            >
              −
            </button>
            <input
              type="number"
              step={1}
              min={1}
              max={balance}
              value={tradeAmount}
              onChange={(e) => updateTradeAmount(Number(e.target.value) || 1)}
              className="h-9 min-w-0 flex-1 rounded border border-border bg-background px-2 text-center tabular-nums outline-none focus:border-primary sm:h-7"
            />
            <button
              onClick={() => updateTradeAmount(tradeAmount + 1)}
              className="h-9 w-9 rounded border border-border bg-background text-foreground hover:bg-accent sm:h-7 sm:w-7"
            >
              +
            </button>
          </div>
          <div className="flex flex-wrap gap-1 pt-1">
            {[5, 10, 25, 50, 100].map((v) => (
              <button
                key={v}
                onClick={() => updateTradeAmount(v)}
                className={`rounded px-2 py-1 text-[10px] transition-colors sm:px-1.5 sm:py-0.5 ${
                  tradeAmount === v
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                {CURRENCY_SYMBOL}
                {v}
              </button>
            ))}
          </div>
          {tradeAmount > balance && <p className="text-[10px] text-bear">Insufficient balance</p>}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-[10px] uppercase text-muted-foreground">Stop Loss</label>
            <input
              value={sl}
              onChange={(e) => setSl(e.target.value)}
              placeholder="—"
              className="h-9 w-full rounded border border-border bg-background px-2 text-right tabular-nums outline-none focus:border-bear sm:h-7"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] uppercase text-muted-foreground">Take Profit</label>
            <input
              value={tp}
              onChange={(e) => setTp(e.target.value)}
              placeholder="—"
              className="h-9 w-full rounded border border-border bg-background px-2 text-right tabular-nums outline-none focus:border-bull sm:h-7"
            />
          </div>
        </div>

        <div className="space-y-1 rounded border border-border bg-background p-2 text-[10px]">
          <Row label="Spread" value={`${spreadPts.toFixed(1)} pts`} />
          <Row label="Contract" value={contractSize(symbol).toLocaleString()} />
          <Row
            label="Margin Req."
            value={`${CURRENCY_SYMBOL} ${margin.toFixed(2)}`}
            accent={canTrade ? undefined : "bear"}
          />
          <Row label="Pip value" value={`${CURRENCY_SYMBOL} ${pipValue.toFixed(2)}`} />
        </div>
      </div>

      <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-border p-3">
        <button
          onClick={() => submit("SELL")}
          disabled={!canTrade}
          className="flex h-11 items-center justify-center gap-1.5 rounded-md bg-bear text-[13px] font-bold text-white transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 sm:h-9 sm:text-[12px]"
        >
          <ArrowDown className="h-4 w-4 sm:h-3.5 sm:w-3.5" /> SELL
        </button>
        <button
          onClick={() => submit("BUY")}
          disabled={!canTrade}
          className="flex h-11 items-center justify-center gap-1.5 rounded-md bg-bull text-[13px] font-bold text-[#052028] transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 sm:h-9 sm:text-[12px]"
        >
          <ArrowUp className="h-4 w-4 sm:h-3.5 sm:w-3.5" /> BUY
        </button>
      </div>
    </div>
  );
}

/** Desktop side panel — unchanged appearance. Hidden on small screens. */
export function TradePanel({ symbol }: { symbol: string }) {
  return (
    <aside className="hidden h-full w-[260px] shrink-0 border-l border-border bg-card lg:block">
      <TradePanelContent symbol={symbol} />
    </aside>
  );
}

function Row({ label, value, accent }: { label: string; value: string; accent?: "bear" }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className={`tabular-nums ${accent === "bear" ? "text-bear" : "text-foreground"}`}>
        {value}
      </span>
    </div>
  );
}
