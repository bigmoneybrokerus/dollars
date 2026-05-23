import { useEffect, useState } from "react";
import { X, Plus } from "lucide-react";
import { TradePanelContent } from "./TradePanel";

interface Props {
  symbol: string;
}

/**
 * Mobile-only: a floating action button that opens a bottom sheet
 * with the full trade panel. Hidden on lg+ (desktop side panel handles it).
 */
export function MobileTradeSheet({ symbol }: Props) {
  const [open, setOpen] = useState(false);

  // Lock body scroll while open
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <>
      {/* Floating action button */}
      <button
        onClick={() => setOpen(true)}
        aria-label="New order"
        className="fixed bottom-5 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_0_28px_-6px_oklch(0.66_0.20_245)] transition-transform active:scale-95 lg:hidden"
      >
        <Plus className="h-6 w-6" />
      </button>

      {/* Backdrop + Sheet */}
      <div
        className={`fixed inset-0 z-[60] lg:hidden ${open ? "pointer-events-auto" : "pointer-events-none"}`}
        aria-hidden={!open}
      >
        <div
          onClick={() => setOpen(false)}
          className={`absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-200 ${
            open ? "opacity-100" : "opacity-0"
          }`}
        />
        <div
          className={`absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col overflow-hidden rounded-t-2xl border-t border-border bg-card shadow-2xl transition-transform duration-300 ${
            open ? "translate-y-0" : "translate-y-full"
          }`}
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          <div className="relative flex shrink-0 items-center justify-center border-b border-border py-2">
            <span className="absolute left-1/2 top-1.5 h-1 w-10 -translate-x-1/2 rounded-full bg-muted-foreground/40" />
            <span className="mt-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              New Order · {symbol}
            </span>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="absolute right-2 top-2 rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-hidden">
            <TradePanelContent symbol={symbol} onSubmitted={() => setOpen(false)} />
          </div>
        </div>
      </div>
    </>
  );
}
