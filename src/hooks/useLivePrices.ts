import { useEffect, useRef, useState } from "react";
import { MarketStore } from "@/lib/marketStore";

/** Returns a live map of symbol -> { bid, ask, price } that refreshes ~10Hz. */
export function useLivePrices(
  symbols: string[],
): Map<string, { bid: number; ask: number; price: number }> {
  const mapRef = useRef(new Map<string, { bid: number; ask: number; price: number }>());
  const [, force] = useState(0);

  useEffect(() => {
    // seed
    for (const s of symbols) {
      const st = MarketStore.getState(s);
      if (st) mapRef.current.set(s, { bid: st.bid, ask: st.ask, price: st.price });
    }
    let dirty = false;
    const unsub = MarketStore.subscribePrice("*", (s) => {
      if (!symbols.includes(s.meta.symbol)) return;
      mapRef.current.set(s.meta.symbol, { bid: s.bid, ask: s.ask, price: s.price });
      dirty = true;
    });
    let raf = 0;
    const tick = () => {
      if (dirty) {
        dirty = false;
        force((n) => n + 1);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      unsub();
      cancelAnimationFrame(raf);
    };
  }, [symbols.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps

  return mapRef.current;
}
