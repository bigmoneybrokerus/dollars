import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { signup } from "@/lib/auth.functions";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Tradex OS" },
      {
        name: "description",
        content: "Open a free Tradex OS trading terminal account.",
      },
    ],
  }),
  component: SignupPage,
});

interface FormState {
  username: string;
  email: string;
  phoneNumber: string;
  password: string;
  confirmPassword: string;
  termsAccepted: boolean;
}

function passwordStrength(p: string) {
  let score = 0;
  if (p.length >= 8) score++;
  if (/[A-Z]/.test(p)) score++;
  if (/[a-z]/.test(p)) score++;
  if (/[0-9]/.test(p)) score++;
  if (/[^A-Za-z0-9]/.test(p)) score++;
  return Math.min(score, 5);
}

function SignupPage() {
  const signupFn = useServerFn(signup);
  const navigate = useNavigate();
  const [form, setForm] = useState<FormState>({
    username: "",
    email: "",
    phoneNumber: "",
    password: "",
    confirmPassword: "",
    termsAccepted: false,
  });
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const strength = useMemo(() => passwordStrength(form.password), [form.password]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const validate = () => {
    const e: Partial<Record<keyof FormState, string>> = {};
    if (form.username.length < 3) e.username = "At least 3 characters";
    else if (!/^[a-zA-Z0-9_]+$/.test(form.username))
      e.username = "Letters, numbers, underscores only";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) e.email = "Invalid email";
    if (!/^\+?[0-9\s\-()]{7,20}$/.test(form.phoneNumber)) e.phoneNumber = "Invalid phone number";
    if (form.password.length < 8) e.password = "At least 8 characters";
    else if (
      !/[A-Z]/.test(form.password) ||
      !/[a-z]/.test(form.password) ||
      !/[0-9]/.test(form.password)
    )
      e.password = "Mix upper, lower, and a number";
    if (form.password !== form.confirmPassword) e.confirmPassword = "Passwords do not match";
    if (!form.termsAccepted) e.termsAccepted = "You must accept the terms";
    return e;
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const v = validate();
    setErrors(v);
    if (Object.keys(v).length > 0) return;

    setLoading(true);
    try {
      await signupFn({
        data: {
          username: form.username,
          email: form.email,
          phoneNumber: form.phoneNumber,
          password: form.password,
          confirmPassword: form.confirmPassword,
          termsAccepted: true,
        },
      });
      toast.success("Account created successfully. Please sign in to continue.");
      setTimeout(() => {
        navigate({ to: "/login" });
      }, 2000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Signup failed. Please try again.";
      setServerError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/2 h-96 w-[40rem] -translate-x-1/2 rounded-full bg-primary/20 blur-[120px]" />
        <div className="absolute bottom-0 left-0 h-72 w-72 rounded-full bg-chart-5/15 blur-[100px]" />
      </div>
      <div className="w-full max-w-lg animate-float-up">
        <div className="mb-8 text-center">
          <Link to="/" className="inline-flex items-center gap-2">
            <img src="/logo.svg" alt="Tradex OS" className="h-9 w-auto" />
            <span className="text-xl font-bold tracking-tight text-foreground">
              Tradex <span className="text-primary">OS</span>
            </span>
          </Link>
          <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
            Open trading account
          </p>
        </div>

        <div className="glass rounded-2xl p-8">
          <h1 className="text-2xl font-semibold text-foreground">Create your terminal</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Free demo with KSh 10,000 starting balance
          </p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Username"
                id="username"
                value={form.username}
                onChange={(v) => set("username", v)}
                placeholder="trader_01"
                error={errors.username}
                autoComplete="username"
              />
              <Field
                label="Phone number"
                id="phone"
                type="tel"
                value={form.phoneNumber}
                onChange={(v) => set("phoneNumber", v)}
                placeholder="+254 700 000 000"
                error={errors.phoneNumber}
                autoComplete="tel"
              />
            </div>
            <Field
              label="Email"
              id="email"
              type="email"
              value={form.email}
              onChange={(v) => set("email", v)}
              placeholder="you@tradex.os"
              error={errors.email}
              autoComplete="email"
            />

            <div>
              <Field
                label="Password"
                id="password"
                type="password"
                value={form.password}
                onChange={(v) => set("password", v)}
                placeholder="At least 8 characters"
                error={errors.password}
                autoComplete="new-password"
              />
              <div className="mt-2 flex gap-1">
                {[0, 1, 2, 3, 4].map((i) => (
                  <span
                    key={i}
                    className={`h-1 flex-1 rounded-full transition-colors ${
                      i < strength
                        ? strength <= 2
                          ? "bg-bear"
                          : strength === 3
                            ? "bg-warning"
                            : "bg-bull"
                        : "bg-border"
                    }`}
                  />
                ))}
              </div>
            </div>

            <Field
              label="Confirm password"
              id="confirmPassword"
              type="password"
              value={form.confirmPassword}
              onChange={(v) => set("confirmPassword", v)}
              placeholder="Repeat password"
              error={errors.confirmPassword}
              autoComplete="new-password"
            />

            <label className="flex items-start gap-3 rounded-md border border-border bg-surface/60 p-3 text-sm">
              <input
                type="checkbox"
                checked={form.termsAccepted}
                onChange={(e) => set("termsAccepted", e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-border bg-input accent-primary"
              />
              <span className="text-muted-foreground">
                I agree to the <span className="text-primary">Terms of Service</span> and{" "}
                <span className="text-primary">Risk Disclosure</span>.
              </span>
            </label>
            {errors.termsAccepted && (
              <p className="-mt-2 text-xs text-destructive">{errors.termsAccepted}</p>
            )}

            {serverError && (
              <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive-foreground">
                {serverError}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md gradient-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-95 disabled:opacity-60 glow-primary"
            >
              {loading ? "Opening account…" : "Open my account"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already trading?{" "}
            <Link to="/login" className="font-medium text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}

function Field(props: {
  label: string;
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  error?: string;
  autoComplete?: string;
}) {
  return (
    <div>
      <label
        htmlFor={props.id}
        className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted-foreground"
      >
        {props.label}
      </label>
      <input
        id={props.id}
        type={props.type ?? "text"}
        autoComplete={props.autoComplete}
        placeholder={props.placeholder}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        className={`auth-input w-full rounded-md px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 ${
          props.error ? "border-destructive focus:border-destructive" : ""
        }`}
      />
      {props.error && <p className="mt-1 text-xs text-destructive">{props.error}</p>}
    </div>
  );
}
