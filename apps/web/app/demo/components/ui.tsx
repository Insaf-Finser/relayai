"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { STATUS_LABEL, type Status } from "../demo-data";

export function SampleBadge({ children = "Sample content" }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-2.5 py-1 text-[11px] font-medium text-text-muted">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-warning" />
      {children}
    </span>
  );
}

export function AppWindow({
  title,
  role,
  children,
}: {
  title: string;
  role: string;
  children: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-[var(--radius-panel)] border border-line bg-surface">
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2">
        <div className="flex items-center gap-2 text-sm">
          <span
            aria-hidden="true"
            className="flex size-6 items-center justify-center rounded-md bg-ink text-[11px] font-bold text-surface"
          >
            R
          </span>
          <span className="font-semibold">{title}</span>
          <span className="text-text-subtle">/</span>
          <span className="text-xs text-text-muted">{role}</span>
        </div>
        <SampleBadge>Sample content, scripted</SampleBadge>
      </div>
      <div className="min-h-[420px]">{children}</div>
    </div>
  );
}

const STATUS_STYLES: Record<Status, string> = {
  OPEN: "border-line bg-paper text-text-muted",
  IN_PROGRESS: "border-ai/30 bg-ai/10 text-ai",
  RESOLVED: "border-live/30 bg-live/10 text-live",
};

export function StatusChip({ status }: { status: Status }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLES[status]}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

type Variant = "primary" | "secondary" | "ai";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-ink text-surface",
  secondary: "border border-line bg-surface text-ink hover:border-ink",
  ai: "bg-ai text-white",
};

export function ActionButton({
  children,
  onClick,
  disabled = false,
  variant = "primary",
  type = "button",
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variant?: Variant;
  type?: "button" | "submit";
  className?: string;
}) {
  return (
    <motion.button
      type={type}
      onClick={onClick}
      disabled={disabled}
      whileHover={disabled ? undefined : { y: -1 }}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      transition={{ duration: 0.14 }}
      className={`interactive inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] px-4 text-sm font-semibold disabled:opacity-45 ${VARIANTS[variant]} ${className}`}
    >
      {children}
    </motion.button>
  );
}

export function Check({ done }: { done: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`relative flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] ${
        done ? "border-ink bg-ink text-surface" : "border-line bg-surface text-text-subtle"
      }`}
    >
      {done ? (
        <motion.svg
          viewBox="0 0 12 12"
          className="size-3"
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.2 }}
        >
          <path d="M2.5 6.5l2.2 2.2 4.8-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </motion.svg>
      ) : null}
    </span>
  );
}

export function Thinking({ label }: { label: string }) {
  return (
    <p role="status" className="flex items-center gap-2 text-xs text-text-muted">
      <span aria-hidden="true" className="flex gap-1">
        {[0, 1, 2].map((dot) => (
          <motion.span
            key={dot}
            className="size-1.5 rounded-full bg-ai"
            animate={{ opacity: [0.25, 1, 0.25] }}
            transition={{ duration: 0.9, repeat: Infinity, delay: dot * 0.15 }}
          />
        ))}
      </span>
      {label}
    </p>
  );
}
