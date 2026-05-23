import { useEffect, useRef, useState, useCallback } from "react";
import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  CrosshairMode,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
  LineStyle,
} from "lightweight-charts";
import {
  type Candle,
  type Timeframe,
  TIMEFRAME_SECONDS,
  aggregate,
  bucketTime,
} from "@/lib/marketSimulator";
import { MarketStore } from "@/lib/marketStore";
import { SYMBOL_MAP, formatPrice } from "@/lib/symbols";

interface Props {
  timeframe: Timeframe;
  symbol: string;
  showMA: boolean;
  showVolume: boolean;
}

interface OHLCInfo {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

function smaSeries(candles: Candle[], period: number) {
  const out: { time: UTCTimestamp; value: number }[] = [];
  let sum = 0;
  for (let i = 0; i < candles.length; i++) {
    sum += candles[i].close;
    if (i >= period) sum -= candles[i - period].close;
    if (i >= period - 1) {
      out.push({ time: candles[i].time as UTCTimestamp, value: sum / period });
    }
  }
  return out;
}

export function TradingChart({ timeframe, symbol, showMA, showVolume }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const maSeriesRef = useRef<ISeriesApi<"Line"> | null>(null);

  const aggregatedRef = useRef<Candle[]>([]);
  const tfRef = useRef<Timeframe>(timeframe);
  const symbolRef = useRef<string>(symbol);
  const showMARef = useRef<boolean>(showMA);

  const [info, setInfo] = useState<OHLCInfo | null>(null);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (!containerRef.current) return;
    const meta = SYMBOL_MAP[symbolRef.current];
    const decimals = meta?.decimals ?? 2;
    const minMove = Math.pow(10, -decimals);

    const chart = createChart(containerRef.current, {
      layout: {
        background: { color: "#0a0e14" },
        textColor: "#b8c0cc",
        fontSize: 11,
        fontFamily:
          'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
      },
      grid: {
        vertLines: { color: "#1a2030", style: LineStyle.Solid },
        horzLines: { color: "#1a2030", style: LineStyle.Solid },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: "#5a6478",
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: "#2a3142",
        },
        horzLine: {
          color: "#5a6478",
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: "#2a3142",
        },
      },
      rightPriceScale: {
        borderColor: "#2a3142",
        scaleMargins: { top: 0.08, bottom: 0.25 },
      },
      timeScale: {
        borderColor: "#2a3142",
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 12,
        barSpacing: 8,
      },
      autoSize: true,
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: true,
      },
      handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#22d3ee",
      downColor: "#ef4444",
      borderUpColor: "#22d3ee",
      borderDownColor: "#ef4444",
      wickUpColor: "#67e8f9",
      wickDownColor: "#fca5a5",
      priceLineVisible: true,
      priceLineWidth: 1,
      priceLineColor: "#60a5fa",
      priceLineStyle: LineStyle.Dashed,
      lastValueVisible: true,
      priceFormat: { type: "price", precision: decimals, minMove },
    });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: "volume" },
      priceScaleId: "vol",
      color: "#3a4255",
    });
    chart.priceScale("vol").applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 },
    });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;

    chart.subscribeCrosshairMove((param) => {
      if (!param.time || !candleSeriesRef.current) {
        setInfo(null);
        return;
      }
      const data = param.seriesData.get(candleSeriesRef.current) as any;
      const volData = param.seriesData.get(volumeSeriesRef.current!) as any;
      if (data) {
        setInfo({
          time: param.time as number,
          open: data.open,
          high: data.high,
          low: data.low,
          close: data.close,
          volume: volData?.value ?? 0,
        });
      }
    });

    return () => {
      chart.remove();
      chartRef.current = null;
    };
  }, []);

  const rebuildAggregated = useCallback(() => {
    const tf = tfRef.current;
    const sym = symbolRef.current;
    const m1 = MarketStore.ensureHistory(sym);
    const agg = aggregate(m1, tf);
    aggregatedRef.current = agg;

    if (!candleSeriesRef.current || !volumeSeriesRef.current) return;

    candleSeriesRef.current.setData(
      agg.map((c) => ({
        time: c.time as UTCTimestamp,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      })),
    );

    volumeSeriesRef.current.setData(
      agg.map((c) => ({
        time: c.time as UTCTimestamp,
        value: c.volume,
        color: c.close >= c.open ? "rgba(34,211,238,0.5)" : "rgba(239,68,68,0.5)",
      })),
    );

    if (maSeriesRef.current) {
      maSeriesRef.current.setData(smaSeries(agg, 20));
    }
  }, []);

  // Apply price format when symbol changes
  const applyPriceFormat = useCallback((sym: string) => {
    const meta = SYMBOL_MAP[sym];
    if (!meta || !candleSeriesRef.current) return;
    const minMove = Math.pow(10, -meta.decimals);
    candleSeriesRef.current.applyOptions({
      priceFormat: { type: "price", precision: meta.decimals, minMove },
    });
  }, []);

  // Symbol change: rebuild + smooth fade
  useEffect(() => {
    symbolRef.current = symbol;
    if (!chartRef.current) return;
    setFading(true);
    applyPriceFormat(symbol);
    rebuildAggregated();
    chartRef.current.timeScale().scrollToRealTime();
    const t = setTimeout(() => setFading(false), 180);
    return () => clearTimeout(t);
  }, [symbol, rebuildAggregated, applyPriceFormat]);

  // Timeframe change
  useEffect(() => {
    tfRef.current = timeframe;
    rebuildAggregated();
    chartRef.current?.timeScale().scrollToRealTime();
  }, [timeframe, rebuildAggregated]);

  // MA toggle
  useEffect(() => {
    showMARef.current = showMA;
    const chart = chartRef.current;
    if (!chart) return;
    if (showMA && !maSeriesRef.current) {
      const s = chart.addSeries(LineSeries, {
        color: "#42a5f5",
        lineWidth: 1,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      maSeriesRef.current = s;
      s.setData(smaSeries(aggregatedRef.current, 20));
    } else if (!showMA && maSeriesRef.current) {
      chart.removeSeries(maSeriesRef.current);
      maSeriesRef.current = null;
    }
  }, [showMA]);

  useEffect(() => {
    volumeSeriesRef.current?.applyOptions({ visible: showVolume });
  }, [showVolume]);

  // Live update for ACTIVE symbol — driven by MarketStore
  useEffect(() => {
    const unsub = MarketStore.subscribeHistory(symbol, (_sym, lastM1) => {
      const tf = tfRef.current;
      const tfSec = TIMEFRAME_SECONDS[tf];
      const agg = aggregatedRef.current;

      if (tf === "M1") {
        const last = agg[agg.length - 1];
        if (!last || last.time !== lastM1.time) {
          agg.push({ ...lastM1 });
        } else {
          last.high = lastM1.high;
          last.low = lastM1.low;
          last.close = lastM1.close;
          last.volume = lastM1.volume;
        }
      } else {
        const aggBucket = bucketTime(lastM1.time, tfSec);
        let last = agg[agg.length - 1];
        if (!last || last.time !== aggBucket) {
          last = {
            time: aggBucket,
            open: lastM1.open,
            high: lastM1.high,
            low: lastM1.low,
            close: lastM1.close,
            volume: lastM1.volume,
          };
          agg.push(last);
        } else {
          last.high = Math.max(last.high, lastM1.high);
          last.low = Math.min(last.low, lastM1.low);
          last.close = lastM1.close;
          // Approx: track latest m1 contribution; rebuild volume sum from M1 bucket sweep is heavy, just nudge
          last.volume = last.volume + 1;
        }
      }

      const last = agg[agg.length - 1];
      candleSeriesRef.current?.update({
        time: last.time as UTCTimestamp,
        open: last.open,
        high: last.high,
        low: last.low,
        close: last.close,
      });
      volumeSeriesRef.current?.update({
        time: last.time as UTCTimestamp,
        value: last.volume,
        color: last.close >= last.open ? "rgba(34,211,238,0.5)" : "rgba(239,68,68,0.5)",
      });

      if (showMARef.current && maSeriesRef.current) {
        const period = 20;
        if (agg.length >= period) {
          let sum = 0;
          for (let i = agg.length - period; i < agg.length; i++) sum += agg[i].close;
          maSeriesRef.current.update({
            time: last.time as UTCTimestamp,
            value: sum / period,
          });
        }
      }
    });
    return unsub;
  }, [symbol]);

  const fmt = (p: number) => formatPrice(symbol, p);
  const fmtTime = (t: number) => {
    const d = new Date(t * 1000);
    return d.toISOString().replace("T", " ").slice(0, 16);
  };

  const change = info ? info.close - info.open : 0;
  const changePct = info && info.open ? (change / info.open) * 100 : 0;

  return (
    <div
      className={`relative h-full w-full transition-opacity duration-150 ${fading ? "opacity-60" : "opacity-100"}`}
    >
      <div className="pointer-events-none absolute left-3 top-2 z-10 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[11px] tracking-tight">
        <span className="font-semibold text-foreground">{symbol}</span>
        <span className="text-muted-foreground">{timeframe}</span>
        {info ? (
          <>
            <span className="text-muted-foreground">
              O <span className="text-foreground">{fmt(info.open)}</span>
            </span>
            <span className="text-muted-foreground">
              H <span className="text-foreground">{fmt(info.high)}</span>
            </span>
            <span className="text-muted-foreground">
              L <span className="text-foreground">{fmt(info.low)}</span>
            </span>
            <span className="text-muted-foreground">
              C <span className="text-foreground">{fmt(info.close)}</span>
            </span>
            <span className={change >= 0 ? "text-bull" : "text-bear"}>
              {change >= 0 ? "+" : ""}
              {change.toFixed(SYMBOL_MAP[symbol]?.decimals ?? 2)} ({changePct.toFixed(2)}%)
            </span>
            <span className="text-muted-foreground">
              Vol <span className="text-foreground">{info.volume}</span>
            </span>
          </>
        ) : (
          <span className="text-muted-foreground">{fmtTime(Math.floor(Date.now() / 1000))}</span>
        )}
      </div>

      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
}
