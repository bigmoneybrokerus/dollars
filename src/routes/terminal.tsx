import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { TradingChart } from "@/components/TradingChart";
import { ChartToolbar } from "@/components/ChartToolbar";
import { MarketWatch } from "@/components/MarketWatch";
import { TopNav } from "@/components/TopNav";
import { TradePanel } from "@/components/TradePanel";
import { MobileTradeSheet } from "@/components/MobileTradeSheet";
import { OpenPositions } from "@/components/OpenPositions";
import { RechargeModal, WithdrawModal } from "@/components/CashModals";
import { MarketStore } from "@/lib/marketStore";
import type { Timeframe } from "@/lib/marketSimulator";
import { me } from "@/lib/auth.functions";

export const Route = createFileRoute("/terminal")({
  component: TerminalPage,
  head: () => ({
    meta: [
      { title: "Tradex OS" },
      {
        name: "description",
        content:
          "Premium MT5-style trading terminal: live Forex, Crypto, Indices, Commodities and Stocks with real-time charts, demo trading, and deposits.",
      },
    ],
  }),
});

const FAV_KEY = "tradex_os_favorites";

function TerminalPage() {
  const navigate = useNavigate();
  const meFn = useServerFn(me);
  const [authChecked, setAuthChecked] = useState(false);
  const [timeframe, setTimeframe] = useState<Timeframe>("M1");
  const [showMA, setShowMA] = useState(true);
  const [showVolume, setShowVolume] = useState(true);
  const [symbol, setSymbol] = useState("EURUSD");
  const [recharge, setRecharge] = useState(false);
  const [withdraw, setWithdraw] = useState(false);
  const [marketsOpen, setMarketsOpen] = useState(false);
  const [favorites, setFavorites] = useState<Set<string>>(new Set(["EURUSD", "BTCUSD", "XAUUSD"]));

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const result = await meFn();
        if (!result.user) {
          navigate({ to: "/login", replace: true });
          return;
        }
      } catch {
        navigate({ to: "/login", replace: true });
        return;
      } finally {
        if (mounted) setAuthChecked(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [meFn, navigate]);

  useEffect(() => {
    if (!authChecked) return;
    try {
      const raw = localStorage.getItem(FAV_KEY) ?? localStorage.getItem("mt5_favorites");
      if (raw) setFavorites(new Set(JSON.parse(raw)));
    } catch {
      /* ignore */
    }
  }, [authChecked]);

  useEffect(() => {
    if (!authChecked) return;
    MarketStore.start();
  }, [authChecked]);

  useEffect(() => {
    if (!authChecked) return;
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify(Array.from(favorites)));
    } catch {
      /* ignore */
    }
  }, [favorites, authChecked]);

  const toggleFavorite = (s: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(s)) next.delete(s);
      else next.add(s);
      return next;
    });
  };

  if (!authChecked) {
    return null;
  }

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-background text-foreground">
      <TopNav
        onRecharge={() => setRecharge(true)}
        onWithdraw={() => setWithdraw(true)}
        onToggleMarkets={() => setMarketsOpen((v) => !v)}
      />
      <ChartToolbar
        timeframe={timeframe}
        onTimeframe={setTimeframe}
        symbol={symbol}
        showMA={showMA}
        showVolume={showVolume}
        onToggleMA={() => setShowMA((v) => !v)}
        onToggleVolume={() => setShowVolume((v) => !v)}
      />
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <MarketWatch
          active={symbol}
          onSelect={setSymbol}
          favorites={favorites}
          onToggleFavorite={toggleFavorite}
          mobileOpen={marketsOpen}
          onCloseMobile={() => setMarketsOpen(false)}
        />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <main className="relative min-h-0 flex-1">
            <TradingChart
              timeframe={timeframe}
              symbol={symbol}
              showMA={showMA}
              showVolume={showVolume}
            />
          </main>
          <div className="hidden h-[36%] min-h-[180px] shrink-0 border-t border-border sm:block">
            <OpenPositions />
          </div>
        </div>
        <TradePanel symbol={symbol} />
      </div>
      <footer className="hidden h-6 shrink-0 items-center justify-between border-t border-border bg-card px-3 font-mono text-[10px] text-muted-foreground sm:flex">
        <span>Tradex OS · 32 instruments · independent live feeds · simulated 5 Hz</span>
        <span>Drag · Wheel zoom · Click symbol to switch · DEMO funds reset anytime</span>
      </footer>

      <MobileTradeSheet symbol={symbol} />

      <RechargeModal open={recharge} onClose={() => setRecharge(false)} />
      <WithdrawModal open={withdraw} onClose={() => setWithdraw(false)} />
    </div>
  );
}
