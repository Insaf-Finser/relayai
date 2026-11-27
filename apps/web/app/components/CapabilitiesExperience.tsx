
"use client";

import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const steps = [
  {
    number: "01",
    title: "One place for every conversation.",
    description:
      "Keep every customer request in view, with its conversation, status and ownership easy to follow.",
    tag: "CONVERSATIONS",
  },
  {
    number: "02",
    title: "Know who's handling what.",
    description:
      "Agents can claim requests, take ownership and see what is waiting in the shared queue.",
    tag: "TEAM WORKFLOW",
  },
  {
    number: "03",
    title: "Understand before you reply.",
    description:
      "Get a quick conversation summary and an AI-suggested reply that agents can review before sending.",
    tag: "AI COPILOT",
  },
  {
    number: "04",
    title: "Keep support knowledge together.",
    description:
      "Add support documents to a shared knowledge base, keeping useful guidance organised for your team.",
    tag: "KNOWLEDGE BASE",
  },
];

export default function CapabilitiesExperience() {
  const sectionRef = useRef<HTMLElement>(null);
    const gridRef = useRef<HTMLDivElement>(null);
    const previewRef = useRef<HTMLDivElement>(null);
  const [activeStep, setActiveStep] = useState(0);
    const [displayedStep, setDisplayedStep] = useState(0);
    const contentRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const section = sectionRef.current;

    if (!section) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const triggers: ScrollTrigger[] = [];

    steps.forEach((_, index) => {
      const trigger = ScrollTrigger.create({
        trigger: section.querySelector(`[data-feature-step="${index}"]`),
        start: "top center",
        end: "bottom center",
        onEnter: () => setActiveStep(index),
        onEnterBack: () => setActiveStep(index),
      });

      triggers.push(trigger);
    });




    const preview = previewRef.current;
const grid = gridRef.current;

const previewScale = preview && grid
  ? gsap.timeline({
      scrollTrigger: {
        trigger: preview,
        start: "top 75%",
        endTrigger: grid,
        end: "bottom 55%",
        scrub: true,
      },
    })
      .fromTo(
        preview,
        { scale: 0.87 },
        { scale: 1, duration: 0.15, ease: "none" }
      )
      .to(preview, {
        scale: 1,
        duration: 0.7,
        ease: "none",
      })
      .to(preview, {
        scale: 0.87,
        duration: 0.15,
        ease: "none",
      })
  : null;

      ScrollTrigger.refresh();
    return () => {
      triggers.forEach((trigger) => trigger.kill());
      previewScale?.scrollTrigger?.kill();
        previewScale?.kill();
    };

  }, []);

  useLayoutEffect(() => {
  if (activeStep === displayedStep) return;

  const content = contentRef.current;
  if (!content) return;

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  if (prefersReducedMotion) {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDisplayedStep(activeStep);
    return;
  }

  const tween = gsap.to(content, {
    opacity: 0,
    y: -14,
    scale: 0.985,
    filter: "blur(5px)",
    duration: 0.22,
    ease: "power2.in",
    onComplete: () => {
      setDisplayedStep(activeStep);
    },
  });

  return () => {
    tween.kill();
  };
}, [activeStep, displayedStep]);

useLayoutEffect(() => {
  const content = contentRef.current;
  if (!content) return;

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  if (prefersReducedMotion) return;

  gsap.fromTo(
    content,
    {
      opacity: 0,
      y: 14,
      scale: 0.985,
      filter: "blur(5px)",
    },
    {
      opacity: 1,
      y: 0,
      scale: 1,
      filter: "blur(0px)",
      duration: 0.45,
      ease: "power3.out",
      clearProps: "all",
    }
  );
}, [displayedStep]);

  return (
    <section
      ref={sectionRef}
      id="capabilities"
      className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 lg:px-12 lg:py-28"
    >
        <div className="relative">




      <div
        ref={gridRef}
        className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-8"
        >
        <div className="space-y-10 lg:space-y-0 lg:pt-[180px]">
          {steps.map((step, index) => (
            <article
              key={step.number}
              data-feature-step={index}
              className={`flex min-h-[55vh] flex-col justify-center border-t border-line py-10 lg:min-h-[68vh] ${
  index === steps.length - 1 ? "lg:pb-[25vh]" : ""
}`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-text-subtle">
                  / {step.number}
                </span>
                <span className="text-[10px] font-semibold tracking-[0.12em] text-text-muted">
                  {step.tag}
                </span>
              </div>

              <h3 className="mt-10 max-w-md font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
                {step.title}
              </h3>

              <p className="mt-5 max-w-md text-sm leading-7 text-text-muted sm:text-base sm:leading-8">
                {step.description}
              </p>

              <div className="mt-8 flex items-center gap-2">
                <span
                  className={`h-[2px] transition-all duration-300 ${
                    activeStep === index ? "w-14 bg-ai" : "w-8 bg-line"
                  }`}
                />
                <span
                  className={`size-1 rounded-full transition-colors duration-300 ${
                    activeStep === index ? "bg-ai" : "bg-line"
                  }`}
                />
              </div>
            </article>
          ))}
        </div>

        <div className="hidden lg:block">
          <div className="sticky top-0">
            <div className="relative z-30 mb-2 -ml-[calc(66.666%_+_2rem)] w-[calc(166.666%_+_2rem)] bg-paper px-5 py-5 sm:px-8 lg:px-12">
  <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end py-5">
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ai">
        02 / Capabilities
      </p>
      <h2 className="mt-4 font-display text-4xl font-semibold tracking-tight sm:text-5xl">
        The work behind good <span>support.</span>
      </h2>
    </div>
    <p className="max-w-sm text-sm leading-7 text-text-muted">
      Bring customer conversations, team handoffs, AI assistance and
      support documentation together in one workspace.
    </p>
  </div>
</div>
            <div
                ref={previewRef}
                className="relative aspect-[1.12/1] overflow-hidden rounded-xl border border-line bg-surface shadow-[0_24px_60px_rgba(20,24,31,0.10)]"
            >
              <div className="flex h-14 items-center justify-between border-b border-line px-5">
                <div className="flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-md bg-ink text-xs font-bold text-white">
                    R
                  </span>
                  <span className="text-sm font-semibold">RelayAI</span>
                  <span className="text-text-subtle">/</span>
                  <span className="text-xs text-text-muted">
                    {steps[displayedStep].tag}
                  </span>
                </div>
                <span className="font-mono text-xs text-text-subtle">
                  {steps[displayedStep].number} / 04
                </span>
              </div>


<div
  ref={contentRef}
  className="h-[calc(100%-3.5rem)] overflow-hidden bg-paper/60 p-5"
>
  {displayedStep  === 0 && (
    <div className="grid h-full grid-cols-[0.8fr_1.2fr] overflow-hidden rounded-lg border border-line bg-surface">
      <div className="border-r border-line p-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold">Inbox</p>
          <span className="font-mono text-[10px] text-text-subtle">08</span>
        </div>
        <div className="mt-3 rounded border border-line bg-paper px-2 py-2 text-[10px] text-text-subtle">
          Search inbox...
        </div>
        <p className="mb-2 mt-5 text-[9px] font-semibold uppercase tracking-wider text-text-subtle">
          Assigned to you
        </p>
        {[
          ["MC", "Maya Chen", "Can't access my account", "2m"],
          ["JD", "Jordan Davis", "Order confirmation", "18m"],
          ["AL", "Alex Lee", "Recent purchase", "1h"],
          ["SK", "Sam Kim", "Payment question", "3h"],
        ].map(([initials, name, message, time], index) => (
          <div
            key={name}
            className={`mb-1 rounded-md p-2 ${
              index === 0 ? "border border-ai/20 bg-ai/5" : ""
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-paper text-[9px] font-semibold">
                {initials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[10px] font-semibold">{name}</p>
                <p className="mt-0.5 truncate text-[9px] text-text-subtle">
                  {message}
                </p>
              </div>
            </div>
            <p className="mt-1 text-right text-[9px] text-text-subtle">{time}</p>
          </div>
        ))}
      </div>

      <div className="flex min-w-0 flex-col">
        <div className="border-b border-line px-4 py-3">
          <p className="text-xs font-semibold">Maya Chen</p>
          <p className="mt-1 text-[10px] text-text-subtle">
            Customer · Account access
          </p>
        </div>
        <div className="flex-1 space-y-4 p-4">
          <p className="text-center text-[9px] text-text-subtle">Today · 10:42 AM</p>
          <div className="max-w-[90%] rounded-lg rounded-tl-sm border border-line bg-paper p-3 text-[10px] leading-5">
            Hi! I&apos;m having trouble accessing my account after resetting my
            password. Could you help?
          </div>
          <div className="ml-auto max-w-[85%] rounded-lg rounded-tr-sm bg-ink p-3 text-[10px] leading-5 text-white">
            Of course, Maya. Let&apos;s work through this together.
          </div>
          <div className="max-w-[90%] rounded-lg rounded-tl-sm border border-line bg-paper p-3 text-[10px] leading-5">
            It says my session has expired whenever I sign in.
          </div>
        </div>
        <div className="border-t border-line p-3">
          <div className="rounded border border-line px-3 py-2 text-[10px] text-text-subtle">
            Write a reply...
          </div>
        </div>
      </div>
    </div>
  )}

  {displayedStep  === 1 && (
    <div className="flex h-full flex-col overflow-hidden rounded-lg border border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <div>
          <p className="text-xs font-semibold">Unassigned queue</p>
          <p className="mt-1 text-[10px] text-text-subtle">
            Requests waiting for an agent
          </p>
        </div>
        <span className="rounded-full bg-accent/50 px-2.5 py-1 text-[9px] font-semibold">
          04 waiting
        </span>
      </div>
      <div className="flex-1 space-y-2 overflow-hidden p-3">
        {[
          ["MC", "Maya Chen", "Account access issue", "2 min ago", "HIGH"],
          ["JD", "Jordan Davis", "Order not received", "8 min ago", "NORMAL"],
          ["AL", "Alex Lee", "Refund request", "14 min ago", "NORMAL"],
        ].map(([initials, name, issue, time, priority], index) => (
          <div
            key={name}
            className={`rounded-lg border p-3 ${
              index === 0 ? "border-ai/40 bg-ai/5" : "border-line"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-full bg-paper text-[9px] font-semibold">
                  {initials}
                </span>
                <div>
                  <p className="text-[10px] font-semibold">{name}</p>
                  <p className="mt-0.5 text-[9px] text-text-subtle">{time}</p>
                </div>
              </div>
              <span className="text-[8px] font-semibold tracking-wider text-text-muted">
                {priority}
              </span>
            </div>
            <p className="mb-3 mt-3 text-[11px] font-medium">{issue}</p>
            <div className="flex items-center justify-between border-t border-line/70 pt-2">
              <span className="text-[9px] text-text-subtle">Awaiting owner</span>
              <span
                className={`rounded px-3 py-1.5 text-[9px] font-semibold ${
                  index === 0 ? "bg-ink text-white" : "bg-paper text-ink"
                }`}
              >
                {index === 0 ? "Claim request ↗" : "View request"}
              </span>
            </div>
          </div>
        ))}
      </div>
      <div className="border-t border-line px-4 py-3 text-[9px] text-text-subtle">
        Showing requests available to your team
      </div>
    </div>
  )}


    {displayedStep === 2 && (
    <div className="grid h-full grid-cols-[0.32fr_0.68fr] overflow-hidden rounded-lg border border-line bg-surface">
        {/* Conversation list */}
        <div className="flex min-w-0 flex-col border-r border-line p-3">
        <div className="border-b border-line pb-3">
            <p className="text-[10px] font-semibold">Conversations</p>
            <p className="mt-1 text-[9px] text-text-subtle">
            Your workspace
            </p>
        </div>

        <p className="mb-2 mt-4 text-[8px] font-semibold uppercase tracking-wider text-text-subtle">
            Assigned to you
        </p>

        {[
            ["MC", "Maya Chen", "Session keeps expiring"],
            ["JD", "Jordan Davis", "Order confirmation"],
            ["AL", "Alex Lee", "Refund request"],
        ].map(([initials, name, subject], index) => (
            <div
            key={name}
            className={`mb-1 rounded-md p-2 ${
                index === 0 ? "border border-ai/30 bg-ai/5" : ""
            }`}
            >
            <div className="flex items-center gap-2">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-paper text-[8px] font-semibold">
                {initials}
                </span>
                <p className="truncate text-[9px] font-semibold">{name}</p>
            </div>
            <p className="mt-1 truncate text-[8px] text-text-subtle">
                {subject}
            </p>
            </div>
        ))}

        <div className="mt-auto border-t border-line pt-3">
            <p className="text-[8px] font-semibold uppercase tracking-wider text-text-subtle">
            Unassigned queue
            </p>
            <p className="mt-1 text-[9px] text-text-muted">
            4 requests waiting
            </p>
        </div>
        </div>

        {/* Actual conversation workspace */}
        <div className="flex min-w-0 flex-col">
        <div className="flex items-center justify-between border-b border-line px-3 py-3">
            <div className="min-w-0">
            <p className="truncate text-[10px] font-semibold">
                Account access issue
            </p>
            <p className="mt-1 text-[8px] text-text-subtle">
                Maya Chen · In progress
            </p>
            </div>
            <span className="shrink-0 rounded-full bg-accent/50 px-2 py-1 text-[8px] font-medium">
            Live
            </span>
        </div>

        <div className="flex-1 space-y-3 overflow-hidden p-3">
            <p className="text-center text-[8px] text-text-subtle">
            Today · 10:42 AM
            </p>

            <div className="max-w-[85%] rounded-lg rounded-tl-sm border border-line bg-paper p-2.5 text-[9px] leading-4">
            I reset my password, but my session keeps expiring whenever I sign in.
            </div>

            <div className="ml-auto max-w-[80%] rounded-lg rounded-tr-sm bg-ink p-2.5 text-[9px] leading-4 text-white">
            Are you seeing this on every sign-in attempt?
            </div>

            <div className="max-w-[85%] rounded-lg rounded-tl-sm border border-line bg-paper p-2.5 text-[9px] leading-4">
            Yes, even after trying again.
            </div>

            <div className="flex justify-end">
            <span className="rounded-md border border-ai/30 bg-ai/5 px-2.5 py-1.5 text-[8px] font-semibold text-ai">
                ✦ Suggest replies
            </span>
            </div>
        </div>

        {/* AI suggestions live inside the composer */}
        <div className="border-t border-line bg-paper/70 p-3">
            <div className="mb-2 flex items-center justify-between">
            <p className="text-[9px] font-semibold">
                ✦ AI reply suggestions
            </p>
            <span className="text-[8px] text-text-subtle">
                Choose a response
            </span>
            </div>

            <div className="mb-2 grid grid-cols-3 gap-1.5">
            {[
                ["Direct", "A concise response"],
                ["Clarifying", "Ask for more detail"],
                ["Empathetic", "A warmer response"],
            ].map(([label, description], index) => (
                <div
                key={label}
                className={`rounded-md border p-2 ${
                    index === 0
                    ? "border-ai/40 bg-ai/5"
                    : "border-line bg-surface"
                }`}
                >
                <p className="text-[8px] font-semibold">{label}</p>
                <p className="mt-1 text-[7px] leading-3 text-text-subtle">
                    {description}
                </p>
                </div>
            ))}
            </div>

            <div className="flex items-center justify-between rounded-md border border-line bg-surface px-3 py-2">
            <span className="text-[8px] text-text-subtle">
                Write a reply...
            </span>
            <span className="rounded bg-ink px-2.5 py-1 text-[8px] font-semibold text-white">
                Send
            </span>
            </div>
            <p className="mt-2 text-right text-[8px] text-text-subtle">
            Review and edit before sending
            </p>
        </div>
        </div>
    </div>
    )}


  {displayedStep  === 3 && (
    <div className="flex h-full flex-col overflow-hidden rounded-lg border border-line bg-surface">
      <div className="border-b border-line p-4">
        <p className="text-xs font-semibold">Knowledge base</p>
        <p className="mt-1 text-[10px] text-text-subtle">
          Find guidance for your next response
        </p>
        <div className="mt-4 flex items-center gap-2 rounded-md border border-ai/30 bg-paper px-3 py-2.5">
          <span className="text-xs text-ai">⌕</span>
          <span className="text-[10px] text-ink">
            password reset session expired
          </span>
          <span className="ml-auto text-[9px] text-text-subtle">↵</span>
        </div>
      </div>
      <div className="flex-1 space-y-2 overflow-hidden p-3">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-[10px] font-semibold">Relevant documents</p>
          <span className="text-[9px] text-text-subtle">3 results</span>
        </div>
        {[
          ["01", "Account access troubleshooting", "Help Center · 4 min read", "PASSWORDS"],
          ["02", "Managing expired sessions", "Technical guide · 3 min read", "SESSIONS"],
          ["03", "Password reset guide", "Help Center · 2 min read", "ACCOUNTS"],
        ].map(([number, title, source, tag], index) => (
          <div
            key={number}
            className={`rounded-lg border p-3 ${
              index === 0 ? "border-ai/30 bg-ai/5" : "border-line"
            }`}
          >
            <div className="flex items-start gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded bg-paper font-mono text-[10px] text-text-muted">
                {number}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-semibold">{title}</p>
                <p className="mt-1 text-[9px] text-text-subtle">{source}</p>
                <span className="mt-2 inline-block rounded bg-paper px-2 py-1 text-[8px] font-semibold tracking-wider text-text-muted">
                  {tag}
                </span>
              </div>
              <span className="text-xs text-ai">↗</span>
            </div>
          </div>
        ))}
      </div>
      <div className="border-t border-line px-4 py-3 text-[9px] text-text-subtle">
        Search across your team&apos;s support documentation
      </div>
    </div>
  )}
</div>

            </div>

            <div className="mt-5 flex items-center justify-between">
              <span className="text-xs text-text-subtle">
                A closer look at RelayAI
              </span>
              <div className="flex gap-1.5">
                {steps.map((step, index) => (
                  <span
                    key={step.number}
                    className={`h-1 rounded-full transition-all duration-300 ${
                      activeStep === index
                        ? "w-8 bg-ai"
                        : "w-3 bg-line"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      </div>
    </section>
  );
}
