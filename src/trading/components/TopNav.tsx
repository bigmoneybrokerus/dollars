import { Bell, ArrowDownToLine, ArrowUpFromLine, User, Menu, LogOut } from "lucide-react";
import { useMemo } from "react";
import { useAccount } from "@/hooks/useAccount";
import { TradingStore, marginFor, pnlFor } from "@/lib/tradingStore";
import { useLivePrices } from "@/hooks/useLivePrices";
import { money, CURRENCY_SYMBOL } from "@/lib/format";
import { useServerFn } from "@tanstack/react-start";
import { logout } from "@/lib/auth.functions";
import { useNavigate } from "@tanstack/react-router";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/trading/components/ui/dropdown-menu";

interface Props {
  onRecharge: () => void;
  onWithdraw: () => void;
  onToggleMarkets?: () => void;
}

export function TopNav({ onRecharge, onWithdraw, onToggleMarkets }: Props) {
  const acc = useAccount();
  const logoutFn = useServerFn(logout);
  const navigate = useNavigate();
  const symbols = useMemo(
    () => Array.from(new Set(acc.open.filter((t) => t.mode === acc.mode).map((t) => t.symbol))),
    [acc.open, acc.mode],
  );
  const prices = useLivePrices(symbols);

  const balance = acc.mode === "DEMO" ? acc.balanceDemo : acc.balanceReal;
  let floatingPnL = 0;
  let usedMargin = 0;
  for (const t of acc.open) {
    if (t.mode !== acc.mode) continue;
    const p = prices.get(t.symbol);
    if (!p) continue;
    const cur = t.side === "BUY" ? p.bid : p.ask;
    floatingPnL += pnlFor(t, cur);
    // Use the trade's reserved amount as used margin
    usedMargin += (t as any).amount ?? marginFor(t.symbol, t.lots, t.entry);
  }
  const equity = balance + floatingPnL;
  const freeMargin = equity - usedMargin;
  const marginLevel = usedMargin > 0 ? (equity / usedMargin) * 100 : 0;

  return (
    <header className="relative z-30 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-card px-2 sm:gap-3 sm:px-3">
      {/* Mobile markets toggle */}
      {onToggleMarkets && (
        <button
          onClick={onToggleMarkets}
          aria-label="Markets"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
      )}

      {/* Logo */}
      <div className="flex shrink-0 items-center gap-2 pr-1 sm:pr-3">
        <img src="/logo.svg" alt="Tradex OS" className="h-8 w-auto" />
        <div className="hidden flex-col leading-tight md:flex">
          <span className="font-mono text-[13px] font-bold tracking-tight text-foreground">
            TRADEX OS
          </span>
          <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
            terminal
          </span>
        </div>
      </div>

      <div className="hidden h-8 w-px bg-border sm:block" />

      {/* Account metrics — horizontally scrollable on small screens */}
      <div className="flex min-w-0 flex-1 items-center gap-3 overflow-x-auto font-mono text-[11px] sm:gap-4 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <Metric label="Balance" value={money(balance)} />
        <Metric
          label="Equity"
          value={money(equity)}
          accent={floatingPnL > 0 ? "bull" : floatingPnL < 0 ? "bear" : undefined}
        />
        <Metric label="Margin" value={money(usedMargin)} className="hidden sm:flex" />
        <Metric label="Free" value={money(freeMargin)} className="hidden md:flex" />
        <Metric
          label="Level"
          value={marginLevel ? `${marginLevel.toFixed(1)}%` : "—"}
          className="hidden md:flex"
        />
        <Metric
          label="P/L"
          value={`${floatingPnL >= 0 ? "+" : ""}${CURRENCY_SYMBOL} ${Math.abs(floatingPnL).toFixed(2)}`}
          accent={floatingPnL >= 0 ? "bull" : "bear"}
        />
      </div>

      {/* DEMO / REAL toggle */}
      <div className="flex shrink-0 items-center rounded-md border border-border bg-background p-0.5 font-mono text-[10px]">
        {(["DEMO", "REAL"] as const).map((m) => (
          <button
            key={m}
            onClick={() => TradingStore.setMode(m)}
            className={`rounded px-2 py-1 transition-colors sm:px-2.5 ${
              acc.mode === m
                ? m === "DEMO"
                  ? "bg-amber-500/20 text-amber-300"
                  : "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      {/* Recharge — full button on desktop, icon on mobile */}
      <button
        onClick={onRecharge}
        className="hidden shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 font-mono text-[11px] font-semibold text-primary-foreground shadow-[0_0_18px_-4px_oklch(0.66_0.20_245)] transition-all hover:brightness-110 active:brightness-95 sm:flex"
      >
        <ArrowDownToLine className="h-3.5 w-3.5" />
        Recharge
      </button>
      <button
        onClick={onRecharge}
        aria-label="Recharge"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-[0_0_18px_-4px_oklch(0.66_0.20_245)] sm:hidden"
      >
        <ArrowDownToLine className="h-4 w-4" />
      </button>

      {/* Withdraw */}
      <button
        onClick={onWithdraw}
        className="hidden shrink-0 items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 font-mono text-[11px] font-semibold text-foreground transition-colors hover:bg-accent sm:flex"
      >
        <ArrowUpFromLine className="h-3.5 w-3.5" />
        Withdraw
      </button>

      <button
        aria-label="Notifications"
        className="relative hidden h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:flex"
      >
        <Bell className="h-4 w-4" />
        <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-primary" />
      </button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            aria-label="Profile"
            className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-foreground transition-colors hover:bg-accent/80 sm:flex"
          >
            <User className="h-4 w-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem
            onClick={async () => {
              await logoutFn();
              navigate({ to: "/login" });
            }}
            className="text-destructive focus:text-destructive"
          >
            <LogOut className="mr-2 h-4 w-4" />
            Logout
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}

function Metric({
  label,
  value,
  accent,
  className = "",
}: {
  label: string;
  value: string;
  accent?: "bull" | "bear";
  className?: string;
}) {
  const cls = accent === "bull" ? "text-bull" : accent === "bear" ? "text-bear" : "text-foreground";
  return (
    <div className={`flex shrink-0 flex-col leading-tight ${className}`}>
      <span className="text-[9px] uppercase tracking-wider text-muted-foreground">{label}</span>
      <span className={`tabular-nums font-semibold ${cls}`}>{value}</span>
    </div>
  );
}
