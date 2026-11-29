"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { ReactNode } from "react";
import { STAGES, type StageId } from "../demo-data";
import { scrollToId, useProgress } from "../progress";
import { ActionButton, Check } from "./ui";

/*
  Shared frame for a stage: explanation, the interaction checklist, replay and
  the completion banner on the left, the sample interface on the right.
  A locked stage shows a muted placeholder and nothing else.
*/

export type StageStep = { id: string; label: string; done: boolean };

export default function StageShell({
  stageId,
  steps,
  onReplay,
  children,
}: {
  stageId: StageId;
  steps: StageStep[];
  onReplay: () => void;
  children: ReactNode;
}) {
  const { isUnlocked, completed } = useProgress();
  const index = STAGES.findIndex((stage) => stage.id === stageId);
  const stage = STAGES[index];
  const previous = STAGES[index - 1];
  const next = STAGES[index + 1];
  const unlocked = isUnlocked(stageId);
  const done = completed[stageId];

  return (
    <section
      id={`stage-${stageId}`}
      aria-labelledby={`stage-${stageId}-title`}
      className="scroll-mt-44 border-b border-line py-12 last:border-b-0 lg:py-16"
    >
      <AnimatePresence mode="wait" initial={false}>
        {!unlocked ? (
          <motion.div
            key="locked"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="rounded-[var(--radius-panel)] border border-dashed border-line px-6 py-8 text-text-subtle"
          >
            <p className="font-mono text-xs">Stage {stage.number}</p>
            <h2
              id={`stage-${stageId}-title`}
              className="font-display mt-1 text-2xl font-semibold"
            >
              {stage.label}
            </h2>
            <p className="mt-2 text-sm">
              Locked. Complete the {previous.label} stage to unlock it.
            </p>
          </motion.div>
        ) : (
          <motion.div
            key="open"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.2, 0.7, 0.2, 1] }}
            className="grid gap-10 lg:grid-cols-12 lg:gap-x-12"
          >
            <div className="lg:col-span-4">
              <p className="font-mono text-xs text-text-subtle">
                Stage {stage.number} of 4 · {stage.person}
              </p>
              <h2
                id={`stage-${stageId}-title`}
                className="font-display mt-2 text-3xl font-semibold leading-[1.08] sm:text-4xl"
              >
                {stage.title}
              </h2>
              <p className="mt-4 text-base leading-7 text-text-muted">
                {stage.intro}
              </p>

              <ol className="mt-7 space-y-3" aria-label="Interactions in this stage">
                {steps.map((step) => (
                  <li key={step.id} className="flex items-start gap-3 text-sm">
                    <Check done={step.done} />
                    <span className={step.done ? "text-ink" : "text-text-muted"}>
                      {step.label}
                      <span className="sr-only">
                        {step.done ? " (done)" : " (not done yet)"}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>

              <div className="mt-6">
                <ActionButton variant="secondary" onClick={onReplay}>
                  Replay this stage
                </ActionButton>
              </div>

              <AnimatePresence>
                {done && (
                  <motion.div
                    key="complete"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="mt-8 rounded-[var(--radius-panel)] border border-live/30 bg-live/10 p-4"
                  >
                    <p className="text-sm font-semibold text-ink">
                      {stage.label} stage complete
                    </p>
                    <p className="mt-1 text-sm text-text-muted">
                      {next
                        ? `${next.label} is now unlocked.`
                        : "All four stages are complete."}
                    </p>
                    <div className="mt-3">
                      <ActionButton
                        onClick={() =>
                          scrollToId(next ? `stage-${next.id}` : "contact")
                        }
                      >
                        {next ? `Continue to ${next.label}` : "Continue to contact"}
                        <span aria-hidden="true">→</span>
                      </ActionButton>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="min-w-0 lg:col-span-8">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
