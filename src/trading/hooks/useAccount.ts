import { useEffect, useState } from "react";
import { TradingStore, type AccountState } from "@/lib/tradingStore";

// SSR-safe default to avoid hydration mismatch (server has no localStorage).
const SSR_DEFAULT: AccountState = {
  mode: "DEMO",
  balanceDemo: 10_000,
  balanceReal: 0,
  open: [],
  closed: [],
};

export function useAccount(): AccountState {
  const [state, setState] = useState<AccountState>(SSR_DEFAULT);
  useEffect(() => {
    // Sync from real store on mount (after hydration).
    setState(TradingStore.get());
    return TradingStore.subscribe(setState);
  }, []);
  return state;
}
