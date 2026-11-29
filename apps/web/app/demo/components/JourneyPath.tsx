"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { STAGES } from "../demo-data";
import { prefersReducedMotion, scrollToId, useProgress } from "../progress";
import { ActionButton } from "./ui";

/*
  The four-stage route. Nodes are real buttons laid out in four equal columns;
  the SVG path sits behind them and draws one segment each time a stage is
  completed. Locked stages are disabled and cannot be entered.
*/

const SEGMENTS = [0, 1, 2];

export default function JourneyPath() {
  const { completed, completedCount, isUnlocked, announcement, restart } =
    useProgress();
  const segmentRefs = useRef<(SVGPathElement | null)[]>([]);
  const drawn = useRef<boolean[]>([false, false, false]);

  useEffect(() => {
    const reduce = prefersReducedMotion();

    SEGMENTS.forEach((index) => {
      const element = segmentRefs.current[index];
      if (!element) return;

      const shouldBeDrawn = completed[STAGES[index].id];

      if (shouldBeDrawn && !drawn.current[index]) {
        drawn.current[index] = true;
        gsap.to(element, {
          strokeDashoffset: 0,
          duration: reduce ? 0 : 0.9,
          ease: "power2.inOut",
        });
      } else if (!shouldBeDrawn && drawn.current[index]) {
        drawn.current[index] = false;
        gsap.set(element, { strokeDashoffset: 1 });
      }
    });
  }, [completed]);

  const activeIndex = STAGES.findIndex((stage) => !completed[stage.id]);

  return (
    <div className="sticky top-16 z-30 border-b border-line bg-paper/95 backdrop-blur supports-[backdrop-filter]:bg-paper/85">
      <div className="mx-auto max-w-[1280px] px-5 pb-3 pt-3 sm:px-8 lg:px-12">
        <div className="flex items-center justify-between gap-3 text-xs text-text-muted">
          <p>
            <span className="font-semibold text-ink">{completedCount} of 4</span>{" "}
            stages complete
          </p>
          {completedCount > 0 ? (
            <ActionButton variant="secondary" onClick={restart} className="!min-h-9 !px-3 text-xs">
              Start over
            </ActionButton>
          ) : (
            <p className="hidden sm:block">Complete each stage to unlock the next.</p>
          )}
        </div>

        <div className="relative mt-3">
          <svg
            aria-hidden="true"
            viewBox="0 0 300 40"
            preserveAspectRatio="none"
            className="pointer-events-none absolute left-[12.5%] top-[18px] h-4 w-3/4 overflow-visible"
          >
            {SEGMENTS.map((index) => {
              const d = `M${index * 100} 20 C ${index * 100 + 30} 4, ${index * 100 + 70} 36, ${index * 100 + 100} 20`;
              return (
                <g key={index}>
                  <path d={d} fill="none" stroke="var(--line)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
                  <path
                    ref={(element) => {
                      segmentRefs.current[index] = element;
                    }}
                    d={d}
                    pathLength={1}
                    fill="none"
                    stroke="var(--ink)"
                    strokeWidth="2"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                    style={{ strokeDasharray: 1, strokeDashoffset: 1 }}
                  />
                </g>
              );
            })}
          </svg>

          <ol className="relative grid grid-cols-4">
            {STAGES.map((stage, index) => {
              const unlocked = isUnlocked(stage.id);
              const done = completed[stage.id];
              const active = index === activeIndex;
              const previous = STAGES[index - 1];

              return (
                <li key={stage.id} className="flex justify-center">
                  <button
                    type="button"
                    disabled={!unlocked}
                    aria-current={active ? "step" : undefined}
                    onClick={() => scrollToId(`stage-${stage.id}`)}
                    className={`interactive group flex min-h-11 flex-col items-center gap-1.5 rounded-[var(--radius-control)] px-1 py-0.5 ${
                      unlocked ? "text-ink" : "text-text-subtle"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`interactive flex size-9 items-center justify-center rounded-full border-2 font-mono text-xs font-semibold ${
                        done
                          ? "border-ink bg-ink text-surface"
                          : active
                            ? "border-ink bg-accent text-ink"
                            : unlocked
                              ? "border-ink bg-surface"
                              : "border-dashed border-line bg-paper"
                      }`}
                    >
                      {done ? (
                        <svg viewBox="0 0 12 12" className="size-3.5">
                          <path d="M2.5 6.5l2.2 2.2 4.8-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      ) : (
                        stage.number
                      )}
                    </span>
                    <span className="text-[11px] font-medium leading-tight sm:text-xs">
                      {stage.label}
                    </span>
                    <span className="sr-only">
                      {!unlocked
                        ? `Locked. Complete ${previous?.label} first.`
                        : done
                          ? "Completed. You can revisit it."
                          : active
                            ? "Current stage."
                            : ""}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        <p className="sr-only" role="status" aria-live="polite">
          {announcement}
        </p>
      </div>
    </div>
  );
}
