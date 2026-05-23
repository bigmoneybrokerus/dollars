import { Bell, ArrowDownToLine, ArrowUpFromLine, User, TrendingUp, Menu } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { useAccount } from "@/hooks/useAccount";
import { TradingStore, marginFor, pnlFor } from "@/lib/tradingStore";
import { useLivePrices } from "@/hooks/useLivePrices";
import { money, CURRENCY_SYMBOL } from "@/lib/format";
import { logout } from "@/lib/auth.functions";

interface Props {
  onRecharge: () => void;
  onWithdraw: () => void;
  onToggleMarkets?: () => void;
}

export function TopNav({ onRecharge, onWithdraw, onToggleMarkets }: Props) {
  const acc = useAccount();
  const navigate = useNavigate();
  const logoutFn = useServerFn(logout);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const profileButtonRef = useRef<HTMLButtonElement>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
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

  useEffect(() => {
    if (!isProfileOpen) return;

    const onDocumentPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (
        profileMenuRef.current?.contains(target ?? null) ||
        profileButtonRef.current?.contains(target ?? null)
      ) {
        return;
      }
      setIsProfileOpen(false);
    };

    const onDocumentKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsProfileOpen(false);
        profileButtonRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", onDocumentPointerDown);
    document.addEventListener("keydown", onDocumentKeyDown);

    return () => {
      document.removeEventListener("pointerdown", onDocumentPointerDown);
      document.removeEventListener("keydown", onDocumentKeyDown);
    };
  }, [isProfileOpen]);

  const onProfileKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setIsProfileOpen(true);
    }
  };

  const onMenuItemPlaceholder = (label: string) => {
    setIsProfileOpen(false);
    toast.info(`${label} coming soon`);
  };

  const onLogout = async () => {
    setLoggingOut(true);
    try {
      await logoutFn();
      setIsProfileOpen(false);
      toast.success("Signed out");
      navigate({ to: "/login" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not sign out right now.";
      toast.error(message);
    } finally {
      setLoggingOut(false);
    }
  };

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
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/15 text-primary">
          <TrendingUp className="h-4 w-4" />
        </div>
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

      <div className="relative z-[90] shrink-0">
        <button
          ref={profileButtonRef}
          type="button"
          aria-label="Profile menu"
          aria-haspopup="menu"
          aria-controls="profile-menu"
          aria-expanded={isProfileOpen}
          onKeyDown={onProfileKeyDown}
          onClick={() => setIsProfileOpen((prev) => !prev)}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-accent text-foreground transition-colors hover:bg-accent/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
        >
          <User className="h-4 w-4" />
        </button>

        <div
          id="profile-menu"
          ref={profileMenuRef}
          role="menu"
          aria-label="Profile options"
          className={`absolute right-0 top-11 w-44 origin-top-right rounded-xl border border-border/80 bg-[#0b1727]/95 p-1.5 shadow-[0_20px_45px_-22px_rgba(0,0,0,0.85)] backdrop-blur-md transition-all duration-200 ${
            isProfileOpen
              ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
              : "pointer-events-none -translate-y-1 scale-95 opacity-0"
          }`}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => onMenuItemPlaceholder("Profile")}
            className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm text-foreground transition-colors hover:bg-primary/15 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
          >
            Profile
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => onMenuItemPlaceholder("Settings")}
            className="mt-0.5 flex w-full items-center rounded-lg px-3 py-2 text-left text-sm text-foreground transition-colors hover:bg-primary/15 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
          >
            Settings
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={loggingOut}
            onClick={onLogout}
            className="mt-1 flex w-full items-center rounded-lg px-3 py-2 text-left text-sm text-bear transition-colors hover:bg-bear/20 hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bear/70"
          >
            {loggingOut ? "Logging out..." : "Logout"}
          </button>
        </div>
      </div>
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
