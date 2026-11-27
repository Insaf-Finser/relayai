
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useAuth } from "../../lib/auth-context";

type WorkspaceShellProps = {
  title: string;
  description?: string;
  children: ReactNode;
};

export default function WorkspaceShell({
  title,
  description,
  children,
}: WorkspaceShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();

  function handleLogout() {
    logout();
    router.replace("/login");
  }

  const navigation = [
    {
      label: "Overview",
      href: "/dashboard",
      visible: true,
    },
    {
      label: "Knowledge",
      href: "/knowledge-base",
      visible: user?.role === "AGENT" || user?.role === "ADMIN",
    },
  ].filter((item) => item.visible);

  return (
    <main className="min-h-dvh bg-paper text-ink">
        <a
  href="#workspace-content"
  className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-3 focus:font-medium focus:text-ink focus:shadow-lg"
>
  Skip to main content
</a>
      <header className="sticky top-0 z-40 border-b border-line bg-surface">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            href="/dashboard"
            className="flex shrink-0 items-center gap-2.5 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ai"
            aria-label="RelayAI workspace overview"
          >
            <span className="flex size-8 items-center justify-center rounded-md bg-ink font-display text-lg font-semibold text-accent">
              R
            </span>
            <span className="font-display text-lg font-semibold tracking-tight">
              RelayAI
            </span>
          </Link>

          <nav
            aria-label="Main navigation"
            className="flex items-center gap-1"
          >
            {navigation.map((item) => {
              const active = pathname === item.href ||
                (item.href !== "/dashboard" &&
                  pathname.startsWith(`${item.href}/`));

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                    active
                      ? "bg-paper text-ink"
                      : "text-text-muted hover:bg-paper hover:text-ink"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex min-w-0 items-center gap-3">
            <div className="hidden min-w-0 text-right sm:block">
              <p className="truncate text-sm font-medium">
                {user?.name}
              </p>
              <p className="text-xs text-text-muted">
                {user?.role}
              </p>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="rounded-md border border-line px-3 py-2 text-sm font-medium text-text-muted transition-colors duration-150 hover:border-ink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ai"
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <div
        id="workspace-content"
        tabIndex={-1}
        className="mx-auto max-w-7xl px-4 py-8 outline-none sm:px-6 sm:py-10 lg:px-8"
        >
        <div className="mb-8">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-text-subtle">
            Workspace
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            {title}
          </h1>
          {description && (
            <p className="mt-2 max-w-2xl text-sm leading-6 text-text-muted sm:text-base">
              {description}
            </p>
          )}
        </div>

        {children}
      </div>
    </main>
  );
}
