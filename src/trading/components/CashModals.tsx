import { useEffect, useState } from "react";
import { X, ArrowDownToLine, ArrowUpFromLine, Info, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { TradingStore } from "@/lib/tradingStore";
import { useAccount } from "@/hooks/useAccount";
import { CURRENCY_SYMBOL } from "@/lib/format";

interface ModalProps {
  open: boolean;
  onClose: () => void;
}

const PAYSTACK_PUBLIC_KEY = "pk_live_e3b870b2bb32b55353ac1f5484eabd8f0dc9b6c5";

// Loose typing for Paystack inline (loaded from CDN).
declare global {
  interface Window {
    PaystackPop?: {
      setup: (config: Record<string, unknown>) => { openIframe: () => void };
    };
  }
}

function uid(prefix = "ref"): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

function ensurePaystackLoaded(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") return reject(new Error("SSR"));
    if (window.PaystackPop) return resolve();
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://js.paystack.co/v1/inline.js"]',
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Paystack load failed")), {
        once: true,
      });
      // Poll fallback (in case load fired earlier)
      let tries = 0;
      const poll = setInterval(() => {
        if (window.PaystackPop) {
          clearInterval(poll);
          resolve();
        } else if (++tries > 50) {
          clearInterval(poll);
          reject(new Error("Paystack not available"));
        }
      }, 100);
      return;
    }
    const s = document.createElement("script");
    s.src = "https://js.paystack.co/v1/inline.js";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Paystack load failed"));
    document.head.appendChild(s);
  });
}

function Shell({
  open,
  onClose,
  title,
  icon,
  children,
}: ModalProps & { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  // Lock body scroll
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[95vh] w-full flex-col overflow-hidden rounded-t-2xl border border-border bg-card shadow-2xl sm:max-w-md sm:rounded-xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-border bg-background/40 px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/15 text-primary">
              {icon}
            </div>
            <span className="font-mono text-[13px] font-semibold">{title}</span>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  );
}

export function RechargeModal({ open, onClose }: ModalProps) {
  const acc = useAccount();
  const [amount, setAmount] = useState("100");
  const [currency, setCurrency] = useState<"KES" | "NGN" | "GHS" | "ZAR">("KES");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const num = Number(amount) || 0;
  const enteredAmount = num;

  // Prefill email from storage
  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = localStorage.getItem("tradex_os_email") ?? localStorage.getItem("lov_email");
    if (saved) setEmail(saved);
  }, []);

  const submit = async () => {
    if (num < 5) {
      toast.error(`Minimum deposit is ${CURRENCY_SYMBOL} 5`);
      return;
    }

    // DEMO: just credit instantly
    if (acc.mode === "DEMO") {
      TradingStore.deposit(num);
      toast.success(`Demo balance topped up by ${CURRENCY_SYMBOL} ${num.toFixed(2)}`);
      onClose();
      return;
    }

    // REAL: Paystack flow
    if (!email || !/.+@.+\..+/.test(email)) {
      toast.error("Enter a valid email for the receipt");
      return;
    }
    try {
      localStorage.setItem("tradex_os_email", email);
    } catch {
      /* ignore */
    }

    setLoading(true);
    try {
      await ensurePaystackLoaded();
    } catch {
      setLoading(false);
      toast.error("Could not load Paystack. Check your connection and try again.");
      return;
    }

    const reference = uid("tradex_os");
    const PaystackPop = window.PaystackPop;
    if (!PaystackPop) {
      setLoading(false);
      toast.error("Paystack unavailable");
      return;
    }

    let credited = false;
    const handler = PaystackPop.setup({
      key: PAYSTACK_PUBLIC_KEY,
      email,
      amount: Math.round(num * 100), // smallest currency unit
      currency,
      ref: reference,
      label: "Tradex OS Recharge",
      callback: (response: { reference: string }) => {
        if (credited) return;
        credited = true;
        TradingStore.deposit(enteredAmount);
        saveDepositHistory({
          id: uid("paystack"),
          reference: response.reference,
          amount: enteredAmount,
          currency,
          date: Date.now(),
        });
        toast.success(`Deposit successful · ${CURRENCY_SYMBOL} ${enteredAmount.toFixed(2)}`);
        onClose();
        setLoading(false);
      },
      onClose: () => {
        setLoading(false);
        toast.message("Payment cancelled");
      },
    });
    handler.openIframe();
  };

  return (
    <Shell
      open={open}
      onClose={loading ? () => {} : onClose}
      title="Recharge Account"
      icon={<ArrowDownToLine className="h-3.5 w-3.5" />}
    >
      <div className="space-y-3 font-mono text-[12px]">
        <div className="rounded-md border border-border bg-background p-2 text-[11px] text-muted-foreground">
          Current mode:{" "}
          <span className={acc.mode === "DEMO" ? "text-amber-300" : "text-primary"}>
            {acc.mode}
          </span>
          {acc.mode === "DEMO" && " — funds are virtual."}
        </div>

        <Field label="Amount">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">{CURRENCY_SYMBOL}</span>
            <input
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
              className="h-11 min-w-0 flex-1 rounded border border-border bg-background px-3 text-right tabular-nums text-[15px] outline-none focus:border-primary"
            />
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as typeof currency)}
              className="h-11 shrink-0 rounded border border-border bg-background px-2 text-[12px] outline-none focus:border-primary"
            >
              <option value="KES">KES</option>
              <option value="NGN">NGN</option>
              <option value="GHS">GHS</option>
              <option value="ZAR">ZAR</option>
            </select>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {[50, 100, 500, 1000].map((v) => (
              <button
                key={v}
                onClick={() => setAmount(String(v))}
                className="rounded border border-border bg-background py-2 text-[11px] hover:bg-accent sm:py-1"
              >
                {CURRENCY_SYMBOL} {v}
              </button>
            ))}
          </div>
        </Field>

        {acc.mode === "REAL" && (
          <Field label="Email (for receipt)">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="h-11 w-full rounded border border-border bg-background px-3 text-[13px] outline-none focus:border-primary"
            />
          </Field>
        )}

        <div className="rounded-md border border-border bg-background p-3 text-[11px]">
          <Row label="Amount" value={`${CURRENCY_SYMBOL} ${num.toFixed(2)}`} />
          <Row label="Currency" value={currency} />
          <Row label="Fee" value={`${CURRENCY_SYMBOL} 0.00`} />
          <div className="mt-2 flex items-center justify-between border-t border-border pt-2 font-semibold">
            <span>Total</span>
            <span className="text-primary tabular-nums">
              {CURRENCY_SYMBOL} {num.toFixed(2)}
            </span>
          </div>
        </div>

        {acc.mode === "REAL" && (
          <div className="flex items-start gap-2 rounded-md border border-primary/30 bg-primary/10 p-2 text-[10px] text-primary">
            <Info className="mt-0.5 h-3 w-3 shrink-0" />
            <span>
              Pay with M-Pesa, Card or Bank via Paystack. Balance updates instantly after
              verification.
            </span>
          </div>
        )}

        <button
          onClick={submit}
          disabled={loading}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-md bg-primary font-semibold text-primary-foreground shadow-[0_0_24px_-6px_oklch(0.66_0.20_245)] transition-all hover:brightness-110 disabled:opacity-60"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {acc.mode === "DEMO"
            ? `Top Up ${CURRENCY_SYMBOL} ${num.toFixed(2)}`
            : "Continue to Payment"}
        </button>
      </div>
    </Shell>
  );
}

function saveDepositHistory(entry: {
  id: string;
  reference: string;
  amount: number;
  currency: string;
  date: number;
}) {
  if (typeof window === "undefined") return;
  const key = "tradex_os_real_deposit_history";
  try {
    const raw = localStorage.getItem(key) ?? localStorage.getItem("lov_real_deposit_history");
    const existing = raw ? (JSON.parse(raw) as Array<typeof entry>) : [];
    const next = [entry, ...existing].slice(0, 50);
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

export function WithdrawModal({ open, onClose }: ModalProps) {
  const acc = useAccount();
  const [amount, setAmount] = useState("100");
  const [method, setMethod] = useState<"BANK" | "MOBILE" | "CRYPTO">("MOBILE");
  const [details, setDetails] = useState("");

  const balance = acc.mode === "DEMO" ? acc.balanceDemo : acc.balanceReal;
  const num = Number(amount) || 0;

  const submit = () => {
    if (num <= 0) return toast.error("Enter an amount");
    if (num > balance) return toast.error("Amount exceeds available balance");
    if (!details.trim()) return toast.error("Enter withdrawal details");
    const ok = TradingStore.withdraw(num);
    if (ok) {
      toast.success(`Withdrawal request submitted for ${CURRENCY_SYMBOL} ${num.toFixed(2)}`, {
        description: "Status: PENDING — admin approval required.",
      });
      onClose();
    }
  };

  return (
    <Shell
      open={open}
      onClose={onClose}
      title="Withdraw Funds"
      icon={<ArrowUpFromLine className="h-3.5 w-3.5" />}
    >
      <div className="space-y-3 font-mono text-[12px]">
        <div className="rounded-md border border-border bg-background p-2 text-[11px]">
          <span className="text-muted-foreground">Available </span>
          <span className="tabular-nums text-foreground">
            {CURRENCY_SYMBOL} {balance.toFixed(2)}
          </span>
          <span className="ml-2 text-muted-foreground">({acc.mode})</span>
        </div>

        <Field label="Amount">
          <input
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
            className="h-11 w-full rounded border border-border bg-background px-3 text-right tabular-nums text-[15px] outline-none focus:border-primary"
          />
        </Field>

        <Field label="Method">
          <div className="grid grid-cols-3 gap-1.5">
            {(["MOBILE", "BANK", "CRYPTO"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMethod(m)}
                className={`rounded border py-2 text-[11px] transition-colors ${
                  method === m
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </Field>

        <Field
          label={
            method === "MOBILE"
              ? "M-Pesa / Mobile Money Number"
              : method === "CRYPTO"
                ? "Wallet Address"
                : "Bank Account Details"
          }
        >
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            rows={3}
            placeholder={
              method === "MOBILE"
                ? "+254..."
                : method === "CRYPTO"
                  ? "0x..."
                  : "Bank name, account number, account name"
            }
            className="w-full rounded border border-border bg-background p-2 text-[12px] outline-none focus:border-primary"
          />
        </Field>

        <button
          onClick={submit}
          className="h-12 w-full rounded-md bg-primary font-semibold text-primary-foreground shadow-[0_0_24px_-6px_oklch(0.66_0.20_245)] transition-all hover:brightness-110"
        >
          Submit Withdrawal
        </button>
      </div>
    </Shell>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-0.5">
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
