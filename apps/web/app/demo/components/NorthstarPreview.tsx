"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { prefersReducedMotion } from "../progress";
import { SCENARIO } from "../demo-data";
import { ActionButton, SampleBadge } from "./ui";

gsap.registerPlugin(ScrollTrigger);

/*
  Section 2: a short teaser of the Northstar example. A GSAP timeline plays
  six beats once when the section scrolls into view. It can be paused,
  resumed and replayed. It is a labelled sample, not a working dashboard.
*/

const BEATS = [
  "Maya submits a support request about her delayed order.",
  "The request appears in the agent\u2019s unassigned queue.",
  "Sam claims the conversation.",
  "AI assistance helps Sam prepare a reply.",
  "Knowledge content gives Sam the relevant context.",
  "Priya can see the same conversation as admin.",
];

const BEAT_AT = [0.3, 1.5, 2.7, 3.9, 5.1, 6.3];

export default function NorthstarPreview() {
  const rootRef = useRef<HTMLElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const [beat, setBeat] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const reduced = useReducedMotion();

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const staticState = prefersReducedMotion();

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        paused: true,
        onComplete: () => setPlaying(false),
      });
      timeline.current = tl;

      const chips = gsap.utils.toArray<HTMLElement>("[data-chip]");
      gsap.set(chips, { autoAlpha: 0, y: 12 });

      BEAT_AT.forEach((time, index) => {
        tl.call(() => setBeat(index), undefined, time);
      });

      tl.to("[data-chip='customer']", { autoAlpha: 1, y: 0, duration: 0.5 }, 0.3)
        .to("[data-chip='queue']", { autoAlpha: 1, y: 0, duration: 0.5 }, 1.5)
        .to("[data-chip='claimed']", { autoAlpha: 1, y: 0, duration: 0.5 }, 2.7)
        .to("[data-chip='ai']", { autoAlpha: 1, y: 0, duration: 0.5 }, 3.9)
        .to("[data-chip='knowledge']", { autoAlpha: 1, y: 0, duration: 0.5 }, 5.1)
        .to("[data-chip='admin']", { autoAlpha: 1, y: 0, duration: 0.5 }, 6.3)
        .to({}, { duration: 0.6 });

      if (staticState) {
        tl.progress(1);
        setBeat(BEATS.length - 1);
        return;
      }

      ScrollTrigger.create({
        trigger: root,
        start: "top 65%",
        once: true,
        onEnter: () => {
          setPlaying(true);
          tl.play(0);
        },
      });
    }, root);

    return () => {
      ctx.revert();
      timeline.current = null;
    };
  }, []);

  function toggle() {
    const tl = timeline.current;
    if (!tl) return;
    if (tl.paused() || tl.progress() === 1) {
      if (tl.progress() === 1) tl.restart();
      else tl.play();
      setPlaying(true);
    } else {
      tl.pause();
      setPlaying(false);
    }
  }

  function replay() {
    const tl = timeline.current;
    if (!tl) return;
    setBeat(-1);
    tl.restart();
    setPlaying(true);
  }

  return (
    <section
      ref={rootRef}
      id="example"
      aria-labelledby="example-title"
      className="scroll-mt-20 border-y border-line bg-surface"
    >
      <div className="mx-auto grid max-w-[1280px] gap-12 px-5 py-20 sm:px-8 lg:grid-cols-12 lg:gap-x-12 lg:px-12 lg:py-28">
        <div className="lg:col-span-5">
          <p className="font-mono text-xs text-text-subtle">The example</p>
          <h2
            id="example-title"
            className="font-display mt-3 text-4xl font-semibold leading-[1.05] sm:text-5xl"
          >
            Northstar Support, one delayed order
          </h2>
          <p className="mt-5 max-w-md text-base leading-7 text-text-muted">
            Northstar Support is a fictional company. Maya Chen is its customer,
            Sam is a support agent and Priya is the admin. Order{" "}
            <span className="font-mono text-sm text-ink">{SCENARIO.order}</span>{" "}
            has not arrived. Every person, order and message in this showcase is
            sample data.
          </p>

          <ol className="mt-8 space-y-2" aria-label="What happens in the example">
            {BEATS.map((text, index) => (
              <li
                key={text}
                aria-current={beat === index ? "step" : undefined}
                className={`interactive flex items-start gap-3 rounded-[var(--radius-control)] border px-3 py-2.5 text-sm ${
                  beat === index
                    ? "border-ink bg-paper text-ink"
                    : beat > index
                      ? "border-transparent text-ink"
                      : "border-transparent text-text-subtle"
                }`}
              >
                <span className="font-mono text-xs">{index + 1}</span>
                <span>{text}</span>
              </li>
            ))}
          </ol>

          {!reduced && (
            <div className="mt-6 flex flex-wrap gap-3">
              <ActionButton variant="secondary" onClick={toggle}>
                {playing ? "Pause" : "Play"}
              </ActionButton>
              <ActionButton variant="secondary" onClick={replay}>
                Replay
              </ActionButton>
            </div>
          )}
        </div>

        <div className="lg:col-span-7">
          <div className="rounded-[var(--radius-panel)] border border-line bg-paper p-4 sm:p-6">
            <div className="mb-4 flex justify-end">
              <SampleBadge>Sample teaser, not a live app</SampleBadge>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                { who: "Maya", role: "Customer" },
                { who: "Sam", role: "Agent" },
                { who: "Priya", role: "Admin" },
              ].map((lane) => (
                <div
                  key={lane.who}
                  className="min-h-[300px] rounded-[var(--radius-control)] border border-line bg-surface p-3"
                >
                  <p className="text-sm font-semibold">{lane.who}</p>
                  <p className="text-[11px] text-text-subtle">{lane.role}</p>

                  <div className="mt-4 space-y-2">
                    {lane.who === "Maya" && (
                      <div data-chip="customer" className="rounded-md border border-line bg-paper p-2.5 text-xs">
                        <p className="font-semibold">{SCENARIO.subject}</p>
                        <p className="mt-0.5 text-text-muted">{SCENARIO.order} · Open</p>
                      </div>
                    )}
                    {lane.who === "Sam" && (
                      <>
                        <div data-chip="queue" className="rounded-md border border-line bg-paper p-2.5 text-xs">
                          <p className="font-semibold">Unassigned queue</p>
                          <p className="mt-0.5 text-text-muted">{SCENARIO.subject}</p>
                        </div>
                        <div data-chip="claimed" className="rounded-md border border-ink bg-surface p-2.5 text-xs">
                          <p className="font-semibold">Claimed by Sam</p>
                          <p className="mt-0.5 text-text-muted">In progress</p>
                        </div>
                        <div data-chip="ai" className="rounded-md border border-ai/30 bg-ai/5 p-2.5 text-xs">
                          <p className="font-semibold text-ai">AI draft ready</p>
                          <p className="mt-0.5 text-text-muted">For Sam to review</p>
                        </div>
                        <div data-chip="knowledge" className="rounded-md border border-line bg-paper p-2.5 text-xs">
                          <p className="font-semibold">Knowledge passage found</p>
                          <p className="mt-0.5 text-text-muted">Delivery times and delays</p>
                        </div>
                      </>
                    )}
                    {lane.who === "Priya" && (
                      <div data-chip="admin" className="rounded-md border border-line bg-paper p-2.5 text-xs">
                        <p className="font-semibold">{SCENARIO.subject}</p>
                        <p className="mt-0.5 text-text-muted">Visible to admin · Agent: Sam</p>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <p className="mt-3 text-xs text-text-muted">
            This teaser is short on purpose. The four stages below let you do
            each part yourself.
          </p>
        </div>
      </div>
    </section>
  );
}
