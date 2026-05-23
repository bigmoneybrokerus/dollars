import { useMemo, useState } from "react";
import { X, History as HistoryIcon, Activity } from "lucide-react";
import { toast } from "sonner";
import { useAccount } from "@/hooks/useAccount";
import { useLivePrices } from "@/hooks/useLivePrices";
import { TradingStore, pnlFor, marginFor } from "@/lib/tradingStore";
import { formatPrice } from "@/lib/symbols";
import { money, moneySigned, CURRENCY_SYMBOL } from "@/lib/format";

type Tab = "open" | "history";

function fmtTime(ms: number): string {
  const d = new Date(ms);
  return `${d.toISOString().slice(0, 10)} ${d.toTimeString().slice(0, 5)}`;
}

export function OpenPositions() {
  const acc = useAccount();
  const [tab, setTab] = useState<Tab>("open");

  const openMine = useMemo(() => acc.open.filter((t) => t.mode === acc.mode), [acc.open, acc.mode]);
  const closedMine = useMemo(
    () => acc.closed.filter((t) => t.mode === acc.mode),
    [acc.closed, acc.mode],
  );

  const symbols = useMemo(() => Array.from(new Set(openMine.map((t) => t.symbol))), [openMine]);
  const prices = useLivePrices(symbols);

  let totalPnL = 0;
  let totalMargin = 0;
  for (const t of openMine) {
    const p = prices.get(t.symbol);
    if (!p) continue;
    const cur = t.side === "BUY" ? p.bid : p.ask;
    totalPnL += pnlFor(t, cur);
    totalMargin += (t as any).amount ?? marginFor(t.symbol, t.lots, t.entry);
  }

  const closeOne = (id: string, symbol: string) => {
    const c = TradingStore.closeTrade(id);
    if (c) {
      toast[c.pnl >= 0 ? "success" : "error"](`Closed ${c.side} ${c.lots} ${symbol}`, {
        description: `P/L ${moneySigned(c.pnl)}`,
      });
    }
  };

  return (
    <section className="flex h-full flex-col bg-card font-mono text-[11px]">
      <div className="flex items-center gap-1 border-b border-border px-2">
        <TabBtn
          active={tab === "open"}
          onClick={() => setTab("open")}
          icon={<Activity className="h-3 w-3" />}
        >
          Open Positions <span className="ml-1 text-muted-foreground">({openMine.length})</span>
        </TabBtn>
        <TabBtn
          active={tab === "history"}
          onClick={() => setTab("history")}
          icon={<HistoryIcon className="h-3 w-3" />}
        >
          History <span className="ml-1 text-muted-foreground">({closedMine.length})</span>
        </TabBtn>
        <div className="ml-auto flex items-center gap-4 pr-2 text-[10px]">
          {tab === "open" && (
            <>
              <span className="text-muted-foreground">
                Margin <span className="text-foreground tabular-nums">{money(totalMargin)}</span>
              </span>
              <span className="text-muted-foreground">
                Floating{" "}
                <span className={`tabular-nums ${totalPnL >= 0 ? "text-bull" : "text-bear"}`}>
                  {moneySigned(totalPnL)}
                </span>
              </span>
              <button
                onClick={() => {
                  TradingStore.closeAll();
                  toast.success("Closed all positions");
                }}
                disabled={openMine.length === 0}
                className="rounded border border-border bg-background px-2 py-0.5 text-[10px] text-foreground transition-colors hover:bg-accent disabled:opacity-40"
              >
                Close All
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        {tab === "open" ? (
          <OpenTable rows={openMine} prices={prices} onClose={closeOne} />
        ) : (
          <HistoryTable rows={closedMine} />
        )}
      </div>
    </section>
  );
}

function TabBtn({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 border-b-2 px-3 py-2 transition-colors ${
        active
          ? "border-primary text-foreground"
          : "border-transparent text-muted-foreground hover:text-foreground"
      }`}
    >
      {icon}
      {children}
    </button>
  );
}

function HeaderCell({ children, cls = "" }: { children: React.ReactNode; cls?: string }) {
  return (
    <th
      className={`px-2 py-1.5 text-left font-medium uppercase tracking-wider text-muted-foreground ${cls}`}
    >
      {children}
    </th>
  );
}

function OpenTable({
  rows,
  prices,
  onClose,
}: {
  rows: ReturnType<typeof useAccount>["open"];
  prices: Map<string, { bid: number; ask: number; price: number }>;
  onClose: (id: string, symbol: string) => void;
}) {
  if (rows.length === 0) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center text-[11px] text-muted-foreground">
        No open positions. Use the panel on the right to place an order.
      </div>
    );
  }
  return (
    <table className="w-full text-[11px]">
      <thead className="sticky top-0 bg-card text-[9px]">
        <tr className="border-b border-border">
          <HeaderCell>Symbol</HeaderCell>
          <HeaderCell>Side</HeaderCell>
          <HeaderCell cls="text-right">Amount</HeaderCell>
          <HeaderCell cls="text-right">Lots</HeaderCell>
          <HeaderCell cls="text-right">Entry</HeaderCell>
          <HeaderCell cls="text-right">Current</HeaderCell>
          <HeaderCell cls="text-right">S/L</HeaderCell>
          <HeaderCell cls="text-right">T/P</HeaderCell>
          <HeaderCell>Opened</HeaderCell>
          <HeaderCell cls="text-right">P/L</HeaderCell>
          <HeaderCell cls="text-right">{""}</HeaderCell>
        </tr>
      </thead>
      <tbody>
        {rows.map((t) => {
          const p = prices.get(t.symbol);
          const cur = p ? (t.side === "BUY" ? p.bid : p.ask) : t.entry;
          const pnl = pnlFor(t, cur);
          return (
            <tr key={t.id} className="border-b border-border/40 hover:bg-accent/30">
              <td className="px-2 py-1.5 font-semibold">{t.symbol}</td>
              <td className="px-2 py-1.5">
                <span className={t.side === "BUY" ? "text-bull" : "text-bear"}>{t.side}</span>
              </td>
              <td className="px-2 py-1.5 text-right tabular-nums">
                {CURRENCY_SYMBOL} {t.amount.toFixed(2)}
              </td>
              <td className="px-2 py-1.5 text-right tabular-nums">{t.lots.toFixed(2)}</td>
              <td className="px-2 py-1.5 text-right tabular-nums">
                {formatPrice(t.symbol, t.entry)}
              </td>
              <td className="px-2 py-1.5 text-right tabular-nums">{formatPrice(t.symbol, cur)}</td>
              <td className="px-2 py-1.5 text-right tabular-nums text-muted-foreground">
                {t.sl ? formatPrice(t.symbol, t.sl) : "—"}
              </td>
              <td className="px-2 py-1.5 text-right tabular-nums text-muted-foreground">
                {t.tp ? formatPrice(t.symbol, t.tp) : "—"}
              </td>
              <td className="px-2 py-1.5 text-muted-foreground">{fmtTime(t.openedAt)}</td>
              <td
                className={`px-2 py-1.5 text-right font-semibold tabular-nums ${pnl >= 0 ? "text-bull" : "text-bear"}`}
              >
                {pnl >= 0 ? "+" : "-"}
                {CURRENCY_SYMBOL} {Math.abs(pnl).toFixed(2)}
              </td>
              <td className="px-2 py-1.5 text-right">
                <button
                  onClick={() => onClose(t.id, t.symbol)}
                  className="rounded p-1 text-muted-foreground transition-colors hover:bg-bear/20 hover:text-bear"
                  aria-label="Close trade"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function HistoryTable({ rows }: { rows: ReturnType<typeof useAccount>["closed"] }) {
  if (rows.length === 0) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center text-[11px] text-muted-foreground">
        No closed trades yet.
      </div>
    );
  }
  return (
    <table className="w-full text-[11px]">
      <thead className="sticky top-0 bg-card text-[9px]">
        <tr className="border-b border-border">
          <HeaderCell>Symbol</HeaderCell>
          <HeaderCell>Side</HeaderCell>
          <HeaderCell cls="text-right">Lots</HeaderCell>
          <HeaderCell cls="text-right">Entry</HeaderCell>
          <HeaderCell cls="text-right">Exit</HeaderCell>
          <HeaderCell>Opened</HeaderCell>
          <HeaderCell>Closed</HeaderCell>
          <HeaderCell cls="text-right">P/L</HeaderCell>
        </tr>
      </thead>
      <tbody>
        {rows.map((t) => (
          <tr key={t.id} className="border-b border-border/40 hover:bg-accent/30">
            <td className="px-2 py-1.5 font-semibold">{t.symbol}</td>
            <td className="px-2 py-1.5">
              <span className={t.side === "BUY" ? "text-bull" : "text-bear"}>{t.side}</span>
            </td>
            <td className="px-2 py-1.5 text-right tabular-nums">{t.lots.toFixed(2)}</td>
            <td className="px-2 py-1.5 text-right tabular-nums">
              {formatPrice(t.symbol, t.entry)}
            </td>
            <td className="px-2 py-1.5 text-right tabular-nums">{formatPrice(t.symbol, t.exit)}</td>
            <td className="px-2 py-1.5 text-muted-foreground">{fmtTime(t.openedAt)}</td>
            <td className="px-2 py-1.5 text-muted-foreground">{fmtTime(t.closedAt)}</td>
            <td
              className={`px-2 py-1.5 text-right font-semibold tabular-nums ${t.pnl >= 0 ? "text-bull" : "text-bear"}`}
            >
              {t.pnl >= 0 ? "+" : "-"}
              {CURRENCY_SYMBOL} {Math.abs(t.pnl).toFixed(2)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
