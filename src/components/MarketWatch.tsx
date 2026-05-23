import { useEffect, useMemo, useRef, useState } from "react";
import { Search, Star, ChevronDown, ChevronRight, X } from "lucide-react";
import { MarketStore, type SymbolState } from "@/lib/marketStore";
import { CATEGORIES, SYMBOLS, formatPrice, type MarketCategory } from "@/lib/symbols";

interface Props {
  active: string;
  onSelect: (symbol: string) => void;
  favorites: Set<string>;
  onToggleFavorite: (symbol: string) => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

interface Row {
  symbol: string;
  name: string;
  category: MarketCategory;
  bid: number;
  ask: number;
  dir: "up" | "down" | "flat";
  changePct: number;
}

export function MarketWatch({
  active,
  onSelect,
  favorites,
  onToggleFavorite,
  mobileOpen,
  onCloseMobile,
}: Props) {
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [, force] = useState(0);
  const rowsRef = useRef<Map<string, Row>>(new Map());
  const lastFlashRef = useRef<Map<string, number>>(new Map());

  // Initial seed
  useEffect(() => {
    for (const meta of SYMBOLS) {
      const st = MarketStore.getState(meta.symbol);
      if (!st) continue;
      rowsRef.current.set(meta.symbol, {
        symbol: meta.symbol,
        name: meta.name,
        category: meta.category,
        bid: st.bid,
        ask: st.ask,
        dir: "flat",
        changePct: 0,
      });
    }
    force((n) => n + 1);

    let raf = 0;
    let dirty = false;
    const unsub = MarketStore.subscribePrice("*", (s: SymbolState) => {
      const row = rowsRef.current.get(s.meta.symbol);
      if (!row) return;
      const dir = s.price > s.prevPrice ? "up" : s.price < s.prevPrice ? "down" : row.dir;
      row.bid = s.bid;
      row.ask = s.ask;
      row.dir = dir;
      row.changePct = s.dayOpen ? ((s.price - s.dayOpen) / s.dayOpen) * 100 : 0;
      lastFlashRef.current.set(s.meta.symbol, performance.now());
      dirty = true;
    });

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
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toUpperCase();
    const all = Array.from(rowsRef.current.values());
    return q ? all.filter((r) => r.symbol.includes(q) || r.name.toUpperCase().includes(q)) : all;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, rowsRef.current.size]);

  const grouped = useMemo(() => {
    const favs: Row[] = [];
    const byCat = new Map<MarketCategory, Row[]>();
    for (const r of filtered) {
      if (favorites.has(r.symbol)) favs.push(r);
      const arr = byCat.get(r.category) ?? [];
      arr.push(r);
      byCat.set(r.category, arr);
    }
    return { favs, byCat };
  }, [filtered, favorites]);

  const renderRow = (r: Row) => {
    const isActive = r.symbol === active;
    const isFav = favorites.has(r.symbol);
    const flashAge = performance.now() - (lastFlashRef.current.get(r.symbol) ?? 0);
    const flashing = flashAge < 220;
    const flashCls = flashing
      ? r.dir === "up"
        ? "bg-bull/15"
        : r.dir === "down"
          ? "bg-bear/15"
          : ""
      : "";
    return (
      <button
        key={r.symbol}
        onClick={() => {
          onSelect(r.symbol);
          onCloseMobile?.();
        }}
        className={`group flex w-full items-center gap-1.5 px-2 py-1 font-mono text-[11px] transition-colors ${
          isActive ? "bg-accent text-foreground" : "hover:bg-accent/50"
        } ${flashCls}`}
      >
        <span
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(r.symbol);
          }}
          className={`shrink-0 ${isFav ? "text-amber-400" : "text-muted-foreground/40 hover:text-amber-400"}`}
        >
          <Star className="h-3 w-3" fill={isFav ? "currentColor" : "none"} />
        </span>
        <span className="w-[68px] truncate text-left font-semibold">{r.symbol}</span>
        <span
          className={`w-[64px] text-right tabular-nums ${r.dir === "down" ? "text-bear" : "text-bull"}`}
        >
          {formatPrice(r.symbol, r.bid)}
        </span>
        <span
          className={`w-[64px] text-right tabular-nums ${r.dir === "down" ? "text-bear" : "text-bull"}`}
        >
          {formatPrice(r.symbol, r.ask)}
        </span>
        <span className="ml-auto w-3 shrink-0 text-center">
          {r.dir === "up" ? (
            <span className="text-bull">▲</span>
          ) : r.dir === "down" ? (
            <span className="text-bear">▼</span>
          ) : (
            ""
          )}
        </span>
      </button>
    );
  };

  const renderGroup = (label: string, rows: Row[], key: string) => {
    if (rows.length === 0) return null;
    const isCollapsed = !!collapsed[key];
    return (
      <div key={key} className="border-b border-border/60">
        <button
          onClick={() => setCollapsed((c) => ({ ...c, [key]: !c[key] }))}
          className="flex w-full items-center gap-1 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground hover:bg-accent/40"
        >
          {isCollapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          {label}
          <span className="ml-1 text-muted-foreground/60">{rows.length}</span>
        </button>
        {!isCollapsed && <div>{rows.map(renderRow)}</div>}
      </div>
    );
  };

  const inner = (
    <>
      <div className="flex items-center gap-2 border-b border-border px-2 py-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Market Watch
        </span>
        {onCloseMobile && (
          <button
            onClick={onCloseMobile}
            aria-label="Close"
            className="ml-auto rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <div className="border-b border-border p-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search symbol..."
            className="w-full rounded border border-border bg-background py-1 pl-7 pr-2 font-mono text-[11px] text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
          />
        </div>
      </div>
      <div className="flex items-center gap-1.5 border-b border-border bg-background/40 px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
        <span className="w-3" />
        <span className="w-[68px]">Symbol</span>
        <span className="w-[64px] text-right">Bid</span>
        <span className="w-[64px] text-right">Ask</span>
        <span className="ml-auto w-3" />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {renderGroup("Favorites", grouped.favs, "__fav")}
        {CATEGORIES.map((cat) => renderGroup(cat, grouped.byCat.get(cat) ?? [], cat))}
      </div>
    </>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden h-full w-[260px] shrink-0 flex-col border-r border-border bg-card lg:flex">
        {inner}
      </aside>

      {/* Mobile drawer */}
      <div
        className={`fixed inset-0 z-[55] lg:hidden ${mobileOpen ? "pointer-events-auto" : "pointer-events-none"}`}
        aria-hidden={!mobileOpen}
      >
        <div
          onClick={onCloseMobile}
          className={`absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-200 ${
            mobileOpen ? "opacity-100" : "opacity-0"
          }`}
        />
        <aside
          className={`absolute inset-y-0 left-0 flex w-[82vw] max-w-[300px] flex-col border-r border-border bg-card shadow-2xl transition-transform duration-300 ${
            mobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {inner}
        </aside>
      </div>
    </>
  );
}
