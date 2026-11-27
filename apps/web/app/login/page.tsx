
"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../../lib/auth-context";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      await login(email, password);
      router.replace("/dashboard");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Login failed. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3.5 text-sm text-paper outline-none transition placeholder:text-paper/30 hover:border-white/20 focus:border-accent/60 focus:ring-2 focus:ring-accent/10";

  return (
    <main className="relative flex min-h-screen overflow-hidden bg-ink text-paper">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 -top-40 size-[550px] rounded-full bg-accent/[0.045] blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-48 -left-40 size-[500px] rounded-full bg-accent/[0.035] blur-[120px]"
      />

      <div className="relative mx-auto grid min-h-screen w-full max-w-[1440px] lg:grid-cols-2">
        {/* Brand panel */}
        <section className="relative hidden flex-col justify-between overflow-hidden border-r border-white/[0.07] px-12 py-10 lg:flex xl:px-20">
          <button
            type="button"
            onClick={() => router.back()}
            className="mb-8 inline-flex w-fit items-center gap-2 text-sm font-medium text-paper/50 transition hover:text-accent"
          >
            <span aria-hidden="true">←</span>
            Go back
          </button>
          <Link href="/" className="inline-flex w-fit items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-accent text-ink">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="size-6"
                aria-hidden="true"
              >
                <path
                  d="M5 12.5 9.2 16.5 19 7"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className="font-display text-xl font-semibold tracking-tight">
              Relay<span className="text-accent">AI</span>
            </span>
          </Link>

          <div className="relative z-10 max-w-xl py-16">
            <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">
              <span className="size-1.5 rounded-full bg-accent" />
              The support workspace
            </p>

            <h1 className="mt-7 font-display text-5xl font-semibold leading-[1.08] tracking-tight xl:text-6xl">
              Every conversation.
              <br />
              <span className="text-paper/40">One clearer picture.</span>
            </h1>

            <p className="mt-7 max-w-md text-base leading-8 text-paper/55">
              Bring customer conversations, agent workflows, and useful
              knowledge together in one focused workspace.
            </p>

            <div className="mt-14 grid max-w-md grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/10 bg-white/[0.025] p-4">
                <span className="text-[10px] font-semibold uppercase tracking-widest text-paper/40">
                  Conversations
                </span>
                <p className="mt-3 text-sm font-medium text-paper">
                  Stay in context
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.025] p-4">
                <span className="text-[10px] font-semibold uppercase tracking-widest text-paper/40">
                  Knowledge
                </span>
                <p className="mt-3 text-sm font-medium text-paper">
                  Find what matters
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-paper/30">
            <span>© 2026 RelayAI</span>
            <span>Support, with context.</span>
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 right-0 h-[420px] w-[420px] translate-x-1/3 translate-y-1/3 rounded-full border border-accent/[0.08]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-8 right-8 h-[280px] w-[280px] translate-x-1/3 translate-y-1/3 rounded-full border border-accent/[0.08]"
          />
        </section>

        {/* Login form */}
        <section className="flex flex-col px-5 py-7 sm:px-10 lg:justify-center lg:px-14 xl:px-24">
          <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center">
            <Link href="/" className="mb-14 inline-flex w-fit items-center gap-2 lg:hidden">
              <span className="flex size-9 items-center justify-center rounded-lg bg-accent text-ink">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  className="size-5"
                  aria-hidden="true"
                >
                  <path
                    d="M5 12.5 9.2 16.5 19 7"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span className="font-display text-lg font-semibold">
                Relay<span className="text-accent">AI</span>
              </span>
            </Link>

            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
                Your workspace awaits
              </p>
              <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                Welcome back.
              </h2>
              <p className="mt-3 text-sm leading-6 text-paper/50">
                Sign in to pick up where your team left off.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-10 space-y-6">
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-xs font-semibold text-paper/75"
                >
                  Email address
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  autoFocus
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={inputClass}
                  placeholder="you@example.com"
                />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <label
                    htmlFor="password"
                    className="text-xs font-semibold text-paper/75"
                  >
                    Password
                  </label>
                </div>

                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className={inputClass + " pr-20"}
                    placeholder="Enter your password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute inset-y-0 right-4 text-xs font-semibold text-paper/45 transition hover:text-accent"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-400/20 bg-rose-400/[0.08] px-4 py-3 text-sm leading-6 text-rose-200"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="group flex w-full items-center justify-center gap-3 rounded-xl bg-accent px-5 py-3.5 text-sm font-semibold text-ink transition duration-200 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <span className="size-4 animate-spin rounded-full border-2 border-ink/25 border-t-ink" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign in to RelayAI
                    <span className="transition-transform group-hover:translate-x-1">
                      →
                    </span>
                  </>
                )}
              </button>
            </form>

            <div className="mt-8 border-t border-white/[0.08] pt-7">
              <p className="text-center text-sm text-paper/45">
                New to RelayAI?{" "}
                <Link
                  href="/register"
                  className="font-semibold text-accent transition hover:text-paper"
                >
                  Create an account
                </Link>
              </p>
            </div>
          </div>

          <p className="mt-8 text-center text-[10px] tracking-wide text-paper/25 lg:hidden">
            © 2026 RelayAI
          </p>
        </section>
      </div>
    </main>
  );
}
