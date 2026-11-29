"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { STAGES, type StageId } from "./demo-data";

type Completed = Record<StageId, boolean>;

const EMPTY: Completed = {
  customer: false,
  agent: false,
  admin: false,
  knowledge: false,
};

type ProgressValue = {
  completed: Completed;
  completedCount: number;
  announcement: string;
  isUnlocked: (id: StageId) => boolean;
  completeStage: (id: StageId) => void;
  restart: () => void;
};

const ProgressContext = createContext<ProgressValue | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [completed, setCompleted] = useState<Completed>(EMPTY);
  const [announcement, setAnnouncement] = useState("");

  const isUnlocked = useCallback(
    (id: StageId) => {
      const index = STAGES.findIndex((stage) => stage.id === id);
      if (index <= 0) return true;
      return completed[STAGES[index - 1].id];
    },
    [completed],
  );

  const completeStage = useCallback((id: StageId) => {
    setCompleted((current) => {
      if (current[id]) return current;
      return { ...current, [id]: true };
    });

    const index = STAGES.findIndex((stage) => stage.id === id);
    const next = STAGES[index + 1];
    setAnnouncement(
      next
        ? `${STAGES[index].label} stage complete. ${next.label} stage unlocked.`
        : `${STAGES[index].label} stage complete. All four stages are complete.`,
    );
  }, []);

  const restart = useCallback(() => {
    setCompleted(EMPTY);
    setAnnouncement("Journey restarted. Only the Customer stage is unlocked.");
  }, []);

  const value = useMemo<ProgressValue>(
    () => ({
      completed,
      completedCount: STAGES.filter((stage) => completed[stage.id]).length,
      announcement,
      isUnlocked,
      completeStage,
      restart,
    }),
    [completed, announcement, isUnlocked, completeStage, restart],
  );

  return (
    <ProgressContext.Provider value={value}>
      {children}
    </ProgressContext.Provider>
  );
}

export function useProgress() {
  const value = useContext(ProgressContext);
  if (!value) {
    throw new Error("useProgress must be used inside ProgressProvider.");
  }
  return value;
}

export function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function scrollToId(id: string) {
  const element = document.getElementById(id);
  if (!element) return;
  element.scrollIntoView({
    behavior: prefersReducedMotion() ? "auto" : "smooth",
    block: "start",
  });
}
