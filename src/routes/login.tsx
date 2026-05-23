import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { login } from "@/lib/auth.functions";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Tradex OS" },
      {
        name: "description",
        content: "Sign in to your Tradex OS trading terminal.",
      },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const loginFn = useServerFn(login);
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await loginFn({ data: { identifier, password } });
      toast.success(`Welcome back, ${res.user.username}`);
      navigate({ to: "/terminal" });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Login failed. Please try again.";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <BackgroundGlow />
      <div className="w-full max-w-md animate-float-up">
        <div className="mb-8 text-center">
          <Link to="/" className="inline-flex items-center gap-2">
            <img src="/logo.svg" alt="Tradex OS" className="h-9 w-auto" />
            <span className="text-xl font-bold tracking-tight text-foreground">
              Tradex <span className="text-primary">OS</span>
            </span>
          </Link>
          <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
            Trading Terminal · v1.0
          </p>
        </div>

        <div className="glass rounded-2xl p-8">
          <h1 className="text-2xl font-semibold text-foreground">Sign in</h1>
          <p className="mt-1 text-sm text-muted-foreground">Access your live trading desk</p>

          <form onSubmit={onSubmit} className="mt-6 space-y-5">
            <Field
              label="Username, email, or phone"
              id="identifier"
              type="text"
              autoComplete="username"
              value={identifier}
              onChange={setIdentifier}
              placeholder="trader@tradex.os"
              required
            />
            <Field
              label="Password"
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={setPassword}
              placeholder="••••••••"
              required
            />

            {error && (
              <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive-foreground">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="group relative w-full overflow-hidden rounded-md gradient-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-95 disabled:opacity-60 glow-primary"
            >
              {loading ? "Signing in…" : "Sign in to terminal"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            New to Tradex OS?{" "}
            <Link to="/signup" className="font-medium text-primary hover:underline">
              Open an account
            </Link>
          </p>
        </div>

        <p className="mt-6 text-center font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
          <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-success align-middle animate-pulse-dot" />
          Live · 32 instruments · simulated feed
        </p>
      </div>
    </main>
  );
}

function Field(props: {
  label: string;
  id: string;
  type: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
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
        type={props.type}
        autoComplete={props.autoComplete}
        required={props.required}
        placeholder={props.placeholder}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        className="auth-input w-full rounded-md px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60"
      />
    </div>
  );
}

function BackgroundGlow() {
  return (
    <>
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/2 h-96 w-[40rem] -translate-x-1/2 rounded-full bg-primary/20 blur-[120px]" />
        <div className="absolute bottom-0 right-0 h-72 w-72 rounded-full bg-chart-5/15 blur-[100px]" />
      </div>
    </>
  );
}
