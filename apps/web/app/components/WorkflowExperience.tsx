"use client";

import { memo, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/* -------------------------------------------------------------------------- */
/*  Content                                                                    */
/* -------------------------------------------------------------------------- */

const stages = [
  {
    number: "01",
    title: "A customer reaches out",
    description:
      "Maya submits a request. It appears in Sam's unassigned queue, ready for an agent to pick up.",
    tag: "INCOMING REQUEST",
  },
  {
    number: "02",
    title: "The conversation begins",
    description:
      "Sam claims Maya's request, reviews its details, generates a first reply and sends it. Maya responds.",
    tag: "FIRST RESPONSE",
  },
  {
    number: "03",
    title: "AI helps shape the reply",
    description:
      "Sam explores three suggested replies, compares their tone and checks the sources behind them before choosing one.",
    tag: "AI COPILOT",
  },
  {
    number: "04",
    title: "Knowledge informs the response",
    description:
      "Sam opens a relevant guide, uses its troubleshooting advice to refine the draft and sends the response himself.",
    tag: "KNOWLEDGE BASE",
  },
];

const CUSTOMER_MESSAGE =
  "Hi, I've reset my password twice, but I'm still getting an error when trying to access my workspace. Could you help me figure this out?";

const FIRST_REPLY =
  "Hi Maya, thanks for reaching out. I'll help you get back into your workspace. Could you tell me whether the error appears immediately after entering your password?";

const MAYA_REPLY =
  "It happens right after I enter my password. The page says my workspace couldn't be loaded.";

const SUGGESTIONS = [
  {
    type: "Direct",
    text: "Let's check your workspace access and refresh your session.",
  },
  {
    type: "Clarifying",
    text: "Does the loading error appear every time you sign in?",
  },
  {
    type: "Empathetic",
    text: "I understand how frustrating this must be. I'll help investigate.",
  },
];

const SELECTED = 1; // Sam picks the clarifying suggestion

const FINAL_REPLY =
  "Maya, thanks for explaining. Since authentication is successful, let's refresh your session and check your workspace access. Please sign out, sign back in and try again.";

/* -------------------------------------------------------------------------- */
/*  Timing                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Each stage's interaction plays during the scroll interval that LEADS UP to
 * its description. It is finished by SETTLE of that interval, which leaves a
 * short visual pause before the description reaches the viewport centre.
 */
const SETTLE = 0.88;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const seg = (u: number, a: number, b: number) => clamp01((u - a) / (b - a));
const typed = (text: string, p: number) =>
  text.slice(0, Math.round(text.length * clamp01(p)));


/* -------------------------------------------------------------------------- */
/*  Micro-animations (played once when an element appears)                     */
/* -------------------------------------------------------------------------- */

const MOTION_CSS = `
@keyframes rl-in { from { opacity: 0; transform: translateY(8px) scale(.985); } to { opacity: 1; transform: none; } }
@keyframes rl-panel { from { opacity: 0; transform: translateX(14px); } to { opacity: 1; transform: none; } }
@keyframes rl-blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
@keyframes rl-ping { 0% { transform: scale(1); opacity: .55; } 100% { transform: scale(2.6); opacity: 0; } }
.rl-in { animation: rl-in 360ms cubic-bezier(.2,.7,.2,1) both; }
.rl-panel { animation: rl-panel 420ms cubic-bezier(.2,.7,.2,1) both; }
.rl-caret { animation: rl-blink 900ms steps(1) infinite; }
.rl-ping { transform-box: fill-box; transform-origin: center; animation: rl-ping 1.8s ease-out infinite; }
@keyframes rl-click { 0% { transform: translate(-50%, -50%) scale(.2); opacity: .85; } 100% { transform: translate(-50%, -50%) scale(2.6); opacity: 0; } }
.rl-click { animation: rl-click 520ms ease-out both; }
.rl-noscroll { scrollbar-width: none; }
.rl-noscroll::-webkit-scrollbar { display: none; }
@media (prefers-reduced-motion: reduce) {
  .rl-in, .rl-panel, .rl-caret, .rl-ping, .rl-click { animation: none !important; }
}
`;

/* -------------------------------------------------------------------------- */
/*  SVG helper                                                                 */
/* -------------------------------------------------------------------------- */

function getStageAnchor(
  element: HTMLElement,
  container: HTMLElement,
  side: "left" | "right"
) {
  const stage = element.getBoundingClientRect();
  const parent = container.getBoundingClientRect();

  return {
    x: (side === "right" ? stage.right - 12 : stage.left + 12) - parent.left,
    y: stage.top + stage.height / 2 - parent.top,
  };
}

/* -------------------------------------------------------------------------- */
/*  Laptop screen: a pure function of (n, u)                                   */
/*                                                                             */
/*  n = 0..3  -> the interval leading up to Stage n+1                          */
/*  u = 0..1  -> progress through that stage's interaction                     */
/*                                                                             */
/*  Because it is derived only from scroll, scrolling backwards restores every */
/*  earlier state automatically.                                               */
/* -------------------------------------------------------------------------- */

type Scene = { n: number; u: number };

function AppHeader({ section, live = true }: { section: string; live?: boolean }) {
  return (
    <div className="flex shrink-0 items-center justify-between border-b border-line bg-surface px-3 py-1.5">
      <div className="flex items-center gap-2">
        <div className="flex h-5 w-5 items-center justify-center rounded-md bg-ink font-display text-[9px] font-bold text-surface">
          R
        </div>
        <span className="font-display text-[10px] font-semibold sm:text-xs">
          RelayAI
        </span>
        <span className="text-text-subtle">/ {section}</span>
      </div>
      <div className="flex items-center gap-1.5 text-text-muted">
        <span className={`h-1.5 w-1.5 rounded-full ${live ? "bg-live" : "bg-line"}`} />
        <span>{live ? "Sam · Agent · Connected" : "Sam · Agent"}</span>
      </div>
    </div>
  );
}

function Bubble({
  side,
  who,
  children,
}: {
  side: "agent" | "customer";
  who: string;
  children: React.ReactNode;
}) {
  const agent = side === "agent";
  return (
    <div className={`rl-in flex ${agent ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[88%] rounded-lg px-2.5 py-2 ${
          agent
            ? "rounded-br-sm border border-line bg-surface shadow-sm"
            : "rounded-bl-sm border border-ai/15 bg-[#EDEAFF]"
        }`}
      >
        <p
          className={`mb-1 font-semibold ${
            agent ? "text-right text-text-muted" : "text-ai"
          }`}
        >
          {who}
        </p>
        <p className="leading-[1.5]">{children}</p>
      </div>
    </div>
  );
}

function Pressable({
  pressed,
  className,
  children,
  cursor,
}: {
  pressed: boolean;
  className: string;
  children: React.ReactNode;
  cursor?: string;
}) {
  return (
    <span
      data-cursor={cursor}
      className={`inline-flex items-center gap-1 transition-transform duration-150 ${className} ${
        pressed ? "scale-95 ring-2 ring-accent" : ""
      }`}
    >
      {children}
    </span>
  );
}

function Dots() {
  return (
    <span className="inline-flex gap-0.5" aria-hidden="true">
      <span className="h-1 w-1 animate-pulse rounded-full bg-current" />
      <span className="h-1 w-1 animate-pulse rounded-full bg-current [animation-delay:150ms]" />
      <span className="h-1 w-1 animate-pulse rounded-full bg-current [animation-delay:300ms]" />
    </span>
  );
}

const LaptopScreen = memo(function LaptopScreen({ n, u }: Scene) {
  /* ------------------------------ Stage 01 -------------------------------- */
  if (n === 0 || (n === 1 && u < 0.13)) {
    const arriving = n === 0;
    const toast = arriving && u > 0.12 && u < 0.32;
    const ticketP = arriving ? seg(u, 0.28, 0.55) : 1;
    const waiting = ticketP > 0 ? 1 : 0;
    const claimPressed = n === 1 && u >= 0.06 && u < 0.11;

    return (
      <div className="flex h-full flex-col bg-paper text-ink text-[7px] sm:text-[8px]">
        <AppHeader section="Dashboard" />
        <div className="relative flex min-h-0 flex-1 flex-col p-2 sm:p-3">
          <div className="flex items-end justify-between pb-2">
            <div>
              <h3 className="font-display text-xs font-semibold sm:text-sm">
                Unassigned queue
              </h3>
              <p className="mt-1 text-text-muted">
                Open requests waiting for an agent.
              </p>
            </div>
            <span className="rounded-full border border-line px-1.5 py-0.5 text-text-muted">
              {waiting} waiting
            </span>
          </div>

          <div className="relative min-h-0 flex-1 overflow-hidden rounded-md border border-line bg-surface">
            {ticketP === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <span className="mb-2 h-2 w-2 rounded-full bg-live" />
                <p className="text-[9px] font-semibold">All caught up</p>
                <p className="mt-1 max-w-[60%] text-text-muted">
                  New customer requests will appear here.
                </p>
              </div>
            ) : (
              <div
                style={{
                  opacity: ticketP,
                  transform: `translateY(${(1 - ticketP) * 12}px) scale(${0.985 + 0.015 * ticketP})`,
                }}
              >
                <div className="flex items-center justify-between border-b border-line px-2 py-1.5 sm:px-3">
                  <span className="font-semibold">Waiting to be claimed</span>
                  <span className="text-text-subtle">1</span>
                </div>
                <div className="flex items-start gap-2 p-2 sm:p-3">
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E9E6FF] font-semibold text-ai">
                    MC
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-[8px] font-semibold sm:text-[9px]">
                        Unable to access my workspace
                      </p>
                      <span className="text-text-subtle">Just now</span>
                    </div>
                    <p className="mt-1 text-text-muted">Maya Chen</p>
                    <p className="mt-2 line-clamp-2 leading-3 text-text-muted sm:leading-4">
                      {CUSTOMER_MESSAGE}
                    </p>
                    <div className="mt-2 flex items-center justify-between border-t border-line pt-2">
                      <span className="rounded-full bg-ai/10 px-1.5 py-0.5 font-semibold text-ai">
                        New conversation
                      </span>
                      <Pressable
                        pressed={claimPressed}
                        cursor="claim"
                        className="rounded-md bg-ink px-2 py-1.5 font-semibold text-surface"
                      >
                        Claim conversation
                      </Pressable>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {toast && (
              <div className="rl-in absolute right-2 top-2 rounded-md border border-ai/30 bg-surface px-2 py-1 shadow-sm">
                <span className="font-semibold text-ai">Maya Chen</span>
                <span className="text-text-muted"> is submitting a request</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-2 text-text-subtle">
            <span>Support workspace</span>
            <span>Northstar Support</span>
          </div>
        </div>
      </div>
    );
  }

  return <ConversationView n={n} u={u} />;
});

function ConversationView({ n, u }: Scene) {
  // Keep the newest message in view: whenever the thread grows, scroll to the
  // bottom smoothly.
  const listRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    const inner = innerRef.current;
    if (!list || !inner) return;

    const toBottom = (smooth: boolean) =>
      list.scrollTo({
        top: list.scrollHeight,
        behavior: smooth ? "smooth" : "auto",
      });

    toBottom(false);
    const observer = new ResizeObserver(() => toBottom(true));
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);

  /* --------------------- Conversation workspace state --------------------- */

  // Which messages exist at this point in the story
  let samFirstSent = false;
  let mayaReplied = false;
  let samSecondSent = false;
  let draft = "";
  let draftLabel = "";
  let typing = false;
  let composerSendPressed = false;
  let generateVisible = false;
  let generatePressed = false;
  let generating = false;
  let mayaTyping = false;

  let suggestPressed = false;
  let suggestLoading = false;
  let suggestionsShown = false;
  let compareIndex = -1;
  let selected = -1;
  let sourcesPressed = false;
  let sourcesOpen = false;

  let sourceClicked = false;
  let docOpen = false;
  let guidanceOn = false;

  if (n === 1) {
    // Every result happens AFTER its click:
    //   claim click 0.06-0.10 (conversation opens 0.13)
    //   generate click 0.30-0.34 (loading from 0.36)
    //   send click 0.68-0.72 (message appears 0.74)
    generateVisible = u < 0.74;
    generatePressed = u >= 0.3 && u < 0.35;
    generating = u >= 0.36 && u < 0.46;
    const p = seg(u, 0.46, 0.63);
    if (u >= 0.46 && u < 0.74) {
      draft = typed(FIRST_REPLY, p);
      typing = p < 1;
      draftLabel = "AI-generated draft";
    }
    composerSendPressed = u >= 0.68 && u < 0.73;
    samFirstSent = u >= 0.74;
    mayaTyping = u >= 0.76 && u < 0.86;
    mayaReplied = u >= 0.86;
  } else if (n === 2) {
    //   suggest click 0.12-0.16 (loading 0.18, cards 0.31)
    //   pick click 0.52-0.56 (selected 0.57, draft 0.60)
    //   sources click 0.72-0.76 (panel opens 0.78)
    samFirstSent = true;
    mayaReplied = true;
    suggestPressed = u >= 0.12 && u < 0.17;
    suggestLoading = u >= 0.18 && u < 0.31;
    suggestionsShown = u >= 0.31;
    if (u >= 0.38 && u < 0.43) compareIndex = 0;
    else if (u >= 0.43 && u < 0.49) compareIndex = 2;
    else if (u >= 0.49 && u < 0.57) compareIndex = SELECTED;
    if (u >= 0.57) selected = SELECTED;
    if (u >= 0.6) {
      draft = SUGGESTIONS[SELECTED].text;
      draftLabel = "AI suggestion selected · Draft";
    }
    sourcesPressed = u >= 0.72 && u < 0.77;
    sourcesOpen = u >= 0.78;
  } else {
    //   source click 0.10-0.14 (document opens 0.16)
    //   send click 0.82-0.86 (message appears 0.88)
    samFirstSent = true;
    mayaReplied = true;
    sourcesOpen = true;
    suggestionsShown = false;
    sourceClicked = u >= 0.1 && u < 0.16;
    docOpen = u >= 0.16;
    guidanceOn = u >= 0.3;

    const original = SUGGESTIONS[SELECTED].text;
    if (u < 0.48) {
      draft = original;
      draftLabel = "AI suggestion selected · Draft";
    } else if (u < 0.56) {
      draft = typed(original, 1 - seg(u, 0.48, 0.56));
      draftLabel = "Editing draft";
      typing = true;
    } else if (u < 0.76) {
      draft = typed(FINAL_REPLY, seg(u, 0.56, 0.76));
      draftLabel = "Edited draft · Guide referenced";
      typing = true;
    } else if (u < 0.88) {
      draft = FINAL_REPLY;
      draftLabel = "Edited draft · Guide referenced";
    }
    composerSendPressed = u >= 0.82 && u < 0.87;
    samSecondSent = u >= 0.88;
  }

  const showDetails = !samFirstSent;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-paper text-ink text-[6px] sm:text-[7px]">
      <AppHeader section="Conversations" />

      <div className="flex min-h-0 flex-1">
        {/* Conversation list */}
        <aside className="hidden w-[18%] shrink-0 border-r border-line bg-surface p-1.5 sm:block">
          <p className="mb-1.5 px-0.5 text-text-subtle">Conversations</p>
          <div className="rounded-sm border border-ai/30 bg-paper p-1.5">
            <p className="text-[7px] font-semibold leading-snug">
              Unable to access my workspace
            </p>
            <p className="mt-1 text-text-muted">Maya Chen</p>
            <span className="mt-1.5 inline-block rounded-full bg-live/10 px-1.5 py-0.5 text-live">
              In progress
            </span>
          </div>
        </aside>

        {/* Main conversation */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-between border-b border-line bg-surface px-2.5 py-1.5">
            <div className="min-w-0">
              <p className="truncate font-display text-[8px] font-semibold sm:text-[9px]">
                Unable to access my workspace
              </p>
              <p className="mt-0.5 text-text-muted">Maya Chen · #RL-2048</p>
            </div>
            <span className="shrink-0 rounded-full bg-live/10 px-1.5 py-0.5 text-live">
              In progress
            </span>
          </div>

          <div
            ref={listRef}
            className="rl-noscroll min-h-0 flex-1 overflow-y-auto px-2.5 py-2"
          >
            <div ref={innerRef} className="space-y-1.5">
            {showDetails ? (
              <div className="rounded-sm border border-line bg-surface p-2 shadow-sm">
                <p className="text-[7px] font-semibold sm:text-[8px]">
                  Original request
                </p>
                <p className="mt-1.5 font-medium text-text-subtle">Subject</p>
                <p className="mt-0.5 text-[7px] font-semibold sm:text-[8px]">
                  Unable to access my workspace
                </p>
                <p className="mt-1.5 font-medium text-text-subtle">
                  Description
                </p>
                <p className="mt-0.5 leading-[1.4] text-text-muted">
                  {CUSTOMER_MESSAGE}
                </p>
                {generateVisible && (
                  <div className="mt-2 border-t border-line pt-1.5">
                    <Pressable
                      pressed={generatePressed}
                      cursor="generate"
                      className="rounded-sm bg-ai px-2 py-1 font-semibold text-white"
                    >
                      {generating ? (
                        <>
                          Generating <Dots />
                        </>
                      ) : (
                        "Generate first reply"
                      )}
                    </Pressable>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-sm border border-line bg-surface px-2 py-1">
                <span className="font-semibold">Original request</span>
                <span className="truncate pl-2 text-text-muted">
                  Unable to access my workspace
                </span>
              </div>
            )}

            {samFirstSent && (
              <Bubble side="agent" who="Sam · 10:44 AM">
                {FIRST_REPLY}
              </Bubble>
            )}

            {mayaTyping && (
              <div className="rl-in flex items-center gap-1 text-ai">
                <span className="font-semibold">Maya is typing</span>
                <Dots />
              </div>
            )}

            {mayaReplied && (
              <Bubble side="customer" who="Maya Chen · 10:47 AM">
                {MAYA_REPLY}
              </Bubble>
            )}

            {n === 2 && !suggestionsShown && (
              <Pressable
                pressed={suggestPressed}
                cursor="suggest"
                className="rounded-md border border-ai/30 bg-surface px-2 py-1 font-semibold text-ai"
              >
                ✧ Suggest replies
              </Pressable>
            )}

            {suggestLoading && (
              <div className="rl-in flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-1.5 text-ai">
                <span className="font-semibold">Generating suggestions</span>
                <Dots />
              </div>
            )}

            {suggestionsShown && (
              <div className="rl-in rounded-lg border border-line bg-surface p-1.5 shadow-sm">
                <div className="mb-1.5 flex items-center justify-between">
                  <p className="font-semibold">Suggested replies</p>
                  <Pressable
                    pressed={sourcesPressed}
                    cursor="sources"
                    className="rounded-md border border-line bg-paper px-1.5 py-0.5 font-semibold text-text-muted"
                  >
                    Sources (2)
                  </Pressable>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {SUGGESTIONS.map((s, i) => {
                    const chosen = selected === i;
                    const hover = compareIndex === i;
                    return (
                      <div
                        key={s.type}
                        data-cursor={`sug-${i}`}
                        style={{ animationDelay: `${i * 90}ms` }}
                        className={`rl-in rounded-md border p-1.5 transition-all duration-200 ${
                          chosen
                            ? "border-ai bg-ai/5 shadow-sm"
                            : hover
                              ? "border-ai/40 bg-paper"
                              : "border-line bg-paper"
                        }`}
                      >
                        <p className="mb-0.5 font-semibold text-ai">{s.type}</p>
                        <p className="leading-[1.4] text-text-muted">{s.text}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {samSecondSent && (
              <Bubble side="agent" who="Sam · 10:52 AM">
                {FINAL_REPLY}
              </Bubble>
            )}
            </div>
          </div>

          {/* Composer */}
          <div className="shrink-0 border-t border-line bg-surface p-1.5">
            <div
              data-cursor="composer"
              className={`rounded-md border bg-paper p-1.5 ${
                draft ? "border-ai/30" : "border-line"
              }`}
            >
              <div className="mb-0.5 flex items-center justify-between gap-1">
                <p className="text-text-subtle">Reply to Maya</p>
                {draftLabel && <span className="text-ai">{draftLabel}</span>}
              </div>
              <p className="min-h-[14px] leading-[1.45]">
                {draft ? (
                  <>
                    {draft}
                    {typing && <span className="rl-caret text-ai">▍</span>}
                  </>
                ) : (
                  <span className="text-text-subtle">
                    {n === 1 && u < 0.44
                      ? "Reply to Maya..."
                      : "Write a reply or choose a suggestion..."}
                  </span>
                )}
              </p>
              <div className="mt-1 flex justify-end">
                <Pressable
                  pressed={composerSendPressed}
                  cursor="send"
                  className="rounded-md bg-ink px-2 py-0.5 font-semibold text-surface"
                >
                  Send reply
                </Pressable>
              </div>
            </div>
          </div>
        </div>

        {/* Knowledge Base panel */}
        {sourcesOpen && (
          <aside className="rl-panel flex w-[30%] shrink-0 flex-col border-l border-line bg-surface">
            <div className="shrink-0 border-b border-line px-2 py-1.5">
              <p className="font-display text-[9px] font-semibold">
                Knowledge Base
              </p>
              <p className="mt-0.5 text-text-muted">
                Sources for this conversation
              </p>
            </div>

            {!docOpen ? (
              <div className="min-h-0 flex-1 p-2">
                <p className="mb-1.5 font-semibold text-text-muted">
                  Referenced sources · 2
                </p>
                <div
                  data-cursor="source1"
                  className={`rounded-md border p-1.5 transition-colors ${
                    sourceClicked
                      ? "border-ai bg-ai/10 ring-2 ring-accent"
                      : "border-line bg-paper"
                  }`}
                >
                  <p className="font-semibold">Workspace access guide</p>
                </div>
                <div className="mt-1.5 rounded-md border border-line bg-paper p-1.5">
                  <p className="font-semibold">Session troubleshooting</p>
                </div>
              </div>
            ) : (
              <div className="rl-in min-h-0 flex-1 overflow-hidden p-2">
                <p className="text-text-subtle">Source 1 of 2</p>
                <h4 className="mt-1 font-display text-[9px] font-semibold">
                  Workspace access guide
                </h4>
                <h5 className="mt-2 font-semibold">
                  Troubleshooting workspace loading errors
                </h5>
                <p className="mt-1 leading-[1.5] text-text-muted">
                  If authentication succeeds but the workspace fails to load,
                  check the account&apos;s workspace access and session state.
                </p>
                <p className="mt-1.5 leading-[1.5] text-text-muted">
                  Ask the customer to refresh their session and retry. If the
                  problem continues, verify that the account has access to the
                  requested workspace.
                </p>
                <div
                  data-cursor="guidance"
                  className={`mt-2 rounded-md p-1.5 transition-colors ${
                    guidanceOn ? "bg-ai/10 ring-1 ring-ai/40" : "bg-paper"
                  }`}
                >
                  <p className="font-semibold text-ai">Relevant guidance</p>
                  <p className="mt-0.5 leading-[1.4] text-text-muted">
                    Authentication is succeeding. Check session state and
                    workspace access.
                  </p>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}


/* -------------------------------------------------------------------------- */
/*  Sam's mouse                                                                */
/*                                                                             */
/*  The cursor is driven by the same (n, u) values as the screen, so it glides */
/*  to each control, clicks it, and rewinds when the user scrolls back.        */
/* -------------------------------------------------------------------------- */

type Waypoint = { u: number; target: string };

/**
 * The cursor's route through each interval. Between waypoints it travels on a
 * curved path; between two waypoints with the same target it holds still.
 * Each interval starts where the previous one ended.
 */
const CURSOR_PATHS: Waypoint[][] = [
  // Stage 01: Maya's ticket arrives, Sam moves toward it
  [
    { u: 0, target: "rest" },
    { u: 0.5, target: "rest" },
    { u: 0.74, target: "claim" },
    { u: 1, target: "claim" },
  ],
  // Stage 02: claim, generate, send
  [
    { u: 0, target: "claim" },
    { u: 0.1, target: "claim" },
    { u: 0.26, target: "generate" },
    { u: 0.34, target: "generate" },
    { u: 0.4, target: "generate" },
    { u: 0.52, target: "composer" },
    { u: 0.62, target: "composer" },
    { u: 0.67, target: "send" },
    { u: 0.72, target: "send" },
    { u: 0.95, target: "rest" },
    { u: 1, target: "rest" },
  ],
  // Stage 03: suggest, compare, pick, open sources
  [
    { u: 0, target: "rest" },
    { u: 0.1, target: "suggest" },
    { u: 0.17, target: "suggest" },
    { u: 0.31, target: "suggest" },
    { u: 0.38, target: "sug-0" },
    { u: 0.44, target: "sug-2" },
    { u: 0.5, target: "sug-1" },
    { u: 0.56, target: "sug-1" },
    { u: 0.62, target: "composer" },
    { u: 0.67, target: "composer" },
    { u: 0.72, target: "sources" },
    { u: 0.77, target: "sources" },
    { u: 0.92, target: "rest" },
    { u: 1, target: "rest" },
  ],
  // Stage 04: open the source, read, edit, send
  [
    { u: 0, target: "rest" },
    { u: 0.08, target: "source1" },
    { u: 0.14, target: "source1" },
    { u: 0.26, target: "guidance" },
    { u: 0.42, target: "guidance" },
    { u: 0.48, target: "composer" },
    { u: 0.76, target: "composer" },
    { u: 0.81, target: "send" },
    { u: 0.86, target: "send" },
    { u: 1, target: "rest" },
  ],
];

/** Click windows [from, to) per interval. Results always start after `to`. */
const CURSOR_CLICKS: [number, number][][] = [
  [],
  [
    [0.06, 0.1],
    [0.3, 0.34],
    [0.68, 0.72],
  ],
  [
    [0.12, 0.16],
    [0.52, 0.56],
    [0.72, 0.76],
  ],
  [
    [0.1, 0.14],
    [0.82, 0.86],
  ],
];

/** Pointer size in canvas units (the canvas is scaled up with the laptop). */
const CURSOR_W = 12;
const CURSOR_H = 18;

const easeInOut = (p: number) =>
  p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

const CANVAS_W = 480;
const CANVAS_H = 300;

/**
 * Renders the product UI on a fixed 480x300 canvas and scales it to fit the
 * laptop, so type and spacing stay proportional at any laptop size.
 */
function ScaledCanvas({ scene, desktop }: { scene: Scene; desktop: boolean }) {
  const outerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const scaleRef = useRef(1);

  // Fit the canvas to the laptop screen
  useLayoutEffect(() => {
    const outer = outerRef.current;
    const canvas = canvasRef.current;
    if (!outer || !canvas) return;

    const fit = () => {
      if (!desktop) {
        scaleRef.current = 1;
        canvas.style.transform = "none";
        return;
      }
      // Fit inside both dimensions (the bezel makes the screen slightly
      // wider than 16:10), then centre, so the composer is never clipped.
      const s = Math.min(
        outer.clientWidth / CANVAS_W,
        outer.clientHeight / CANVAS_H
      );
      const ox = (outer.clientWidth - CANVAS_W * s) / 2;
      const oy = (outer.clientHeight - CANVAS_H * s) / 2;
      scaleRef.current = s;
      canvas.style.transform = `translate(${ox}px, ${oy}px) scale(${s})`;
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(outer);
    return () => observer.disconnect();
  }, [desktop]);

  const clickWindows = CURSOR_CLICKS[scene.n] ?? [];
  const clickIndex = clickWindows.findIndex(
    ([from, to]) => scene.u >= from && scene.u < to
  );
  const click = clickIndex >= 0;

  // Remember where each control is (canvas coordinates) so the cursor can aim
  // at controls that are not on screen yet, or that scroll with the chat.
  const positions = useRef(new Map<string, { x: number; y: number }>());

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const cursor = cursorRef.current;
    if (!desktop || !canvas || !cursor) return;

    const place = () => {
      const s = scaleRef.current || 1;
      const box = canvas.getBoundingClientRect();
      const rest = { x: CANVAS_W * 0.64, y: CANVAS_H * 0.74 };

      canvas.querySelectorAll<HTMLElement>("[data-cursor]").forEach((el) => {
        const r = el.getBoundingClientRect();
        positions.current.set(el.dataset.cursor as string, {
          x: (r.left + r.width * 0.55 - box.left) / s,
          y: (r.top + r.height * 0.6 - box.top) / s,
        });
      });

      const posOf = (name: string) =>
        name === "rest" ? rest : (positions.current.get(name) ?? rest);

      const path = CURSOR_PATHS[scene.n];
      let i = 0;
      while (i < path.length - 2 && scene.u > path[i + 1].u) i++;
      const from = path[i];
      const to = path[i + 1];
      const A = posOf(from.target);
      const B = posOf(to.target);

      let x = B.x;
      let y = B.y;
      if (from.target !== to.target) {
        const p = easeInOut(seg(scene.u, from.u, to.u));
        // Curved route: bend the line sideways in proportion to its length
        const dx = B.x - A.x;
        const dy = B.y - A.y;
        const bend = (i % 2 === 0 ? 1 : -1) * 0.18;
        const cx = (A.x + B.x) / 2 - dy * bend;
        const cy = (A.y + B.y) / 2 + dx * bend;
        x = (1 - p) * (1 - p) * A.x + 2 * (1 - p) * p * cx + p * p * B.x;
        y = (1 - p) * (1 - p) * A.y + 2 * (1 - p) * p * cy + p * p * B.y;
      }

      cursor.style.transform = `translate(${x}px, ${y}px)`;
      cursor.style.opacity = "1";
    };

    place();
    // Chat auto-scroll can move controls a moment later: re-aim once it settles
    const timer = window.setTimeout(place, 420);
    return () => window.clearTimeout(timer);
  });

  return (
    <div ref={outerRef} className="relative h-full w-full overflow-hidden">
      <div
        ref={canvasRef}
        className="relative origin-top-left"
        style={
          desktop
            ? { width: CANVAS_W, height: CANVAS_H }
            : { width: "100%", height: "100%" }
        }
      >
        <LaptopScreen n={scene.n} u={scene.u} />

        {desktop && (
          <div
            ref={cursorRef}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 z-50 opacity-0"
            style={{ willChange: "transform" }}
          >
            {click && (
              <span
                key={`${scene.n}-${clickIndex}`}
                className="rl-click absolute left-0 top-0 block rounded-full border-2 border-accent bg-accent/30"
                style={{ width: CURSOR_W * 1.6, height: CURSOR_W * 1.6 }}
              />
            )}
            <svg
              width={CURSOR_W}
              height={CURSOR_H}
              viewBox="0 0 14 18"
              className={`relative origin-top-left transition-transform duration-100 ${
                click ? "scale-[0.86]" : "scale-100"
              }`}
              style={{ filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.4))" }}
            >
              <path
                d="M1 1v14l3.6-3.4 2.4 5.6 2.2-1-2.4-5.4H12z"
                fill="#fff"
                stroke="#171D26"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Section                                                                    */
/* -------------------------------------------------------------------------- */

export default function WorkflowExperience() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const workflowSvgRef = useRef<SVGSVGElement>(null);
  const workflowBasePathRef = useRef<SVGPathElement>(null);
  const workflowProgressPathRef = useRef<SVGPathElement>(null);
  const workflowIndicatorRef = useRef<SVGCircleElement>(null);
  const workflowPulseRef = useRef<SVGCircleElement>(null);
  const milestoneRefs = useRef<(SVGCircleElement | null)[]>([]);
  const laptopPinRef = useRef<HTMLDivElement>(null);
  const workflowTrackRef = useRef<HTMLDivElement>(null);
  const workflowGridRef = useRef<HTMLDivElement>(null);

  const [activeStage, setActiveStage] = useState(0);
  const [scene, setScene] = useState<Scene>({ n: 0, u: 0 });
  const [desktop, setDesktop] = useState(false);

  /* ---------------------------- SVG route geometry ------------------------- */
  const pathLengthRef = useRef(0);
  // Arc length at each milestone: [0, end of seg 1, end of seg 2, total]
  const cumLengthRef = useRef<number[]>([0, 1, 2, 3]);

  useLayoutEffect(() => {
    const grid = workflowGridRef.current;
    const svg = workflowSvgRef.current;
    const basePath = workflowBasePathRef.current;
    const progressPath = workflowProgressPathRef.current;
    const indicator = workflowIndicatorRef.current;

    if (!grid || !svg || !basePath || !progressPath || !indicator) return;

    const updateWorkflowPath = () => {
      const width = grid.clientWidth;
      const height = grid.scrollHeight;
      if (!width || !height) return;

      svg.setAttribute("viewBox", `0 0 ${width} ${height}`);

      const points = stageRefs.current.map((stage, index) =>
        stage
          ? getStageAnchor(stage, grid, index % 2 === 0 ? "left" : "right")
          : null
      );
      if (points.some((p) => !p)) return;

      const pts = points as { x: number; y: number }[];
      const p1 = pts[0];

      // One continuous meander. Every node is entered from above and left
      // heading down, so consecutive segments join with the same tangent (no
      // kinks or hairpins) and the line sweeps from the outer edge of one
      // description to the outer edge of the next.
      const segments = [0, 1, 2].map((i) => {
        const a = pts[i];
        const b = pts[i + 1];
        const reach = (b.y - a.y) * 0.55;
        return (
          `C ${a.x} ${a.y + reach}, ${b.x} ${b.y - reach}, ` + `${b.x} ${b.y}`
        );
      });

      const path = `M ${p1.x} ${p1.y} ${segments.join(" ")}`;

      basePath.setAttribute("d", path);
      progressPath.setAttribute("d", path);
      pathLengthRef.current = basePath.getTotalLength();

      // Real arc length to each milestone, so the indicator reaches a node
      // exactly when its interaction completes even though the segments are
      // different lengths.
      const cum = [0];
      for (let i = 0; i < 3; i++) {
        const tmp = document.createElementNS("http://www.w3.org/2000/svg", "path");
        tmp.setAttribute(
          "d",
          `M ${pts[i].x} ${pts[i].y} ${segments[i]}`
        );
        svg.appendChild(tmp);
        cum.push(cum[i] + tmp.getTotalLength());
        svg.removeChild(tmp);
      }
      cumLengthRef.current = cum;

      points.forEach((point, index) => {
        const milestone = milestoneRefs.current[index];
        if (milestone && point) {
          milestone.setAttribute("cx", String(point.x));
          milestone.setAttribute("cy", String(point.y));
        }
      });

      indicator.setAttribute("cx", String(p1.x));
      indicator.setAttribute("cy", String(p1.y));
      workflowPulseRef.current?.setAttribute("cx", String(p1.x));
      workflowPulseRef.current?.setAttribute("cy", String(p1.y));
    };

    updateWorkflowPath();
    window.addEventListener("resize", updateWorkflowPath);
    ScrollTrigger.addEventListener("refresh", updateWorkflowPath);

    return () => {
      window.removeEventListener("resize", updateWorkflowPath);
      ScrollTrigger.removeEventListener("refresh", updateWorkflowPath);
    };
  }, []);

  /* ------------------------ Pinning and scroll story ----------------------- */
  useLayoutEffect(() => {
    const mm = gsap.matchMedia(sectionRef.current ?? undefined);

    /* Desktop: pinned laptop, scroll drives the whole story */
    mm.add("(min-width: 1024px)", () => {
      setDesktop(true);
      const track = workflowTrackRef.current;
      const pin = laptopPinRef.current;
      if (!track || !pin) return;

      // Verified pin behaviour: unchanged.
      ScrollTrigger.create({
        trigger: track,
        start: "top top+=250",
        end: "bottom bottom",
        pin,
        pinSpacing: false,
        anticipatePin: 1,
        invalidateOnRefresh: true,
      });

      // anchors[0] = where the pin starts (Stage 00)
      // anchors[k] = scroll position at which Stage k's description is centred
      const anchors = [0, 0, 0, 0, 0];

      const measure = () => {
        const y = window.scrollY;
        const vh = window.innerHeight;
        anchors[0] = track.getBoundingClientRect().top + y - 250;
        stageRefs.current.forEach((el, i) => {
          if (!el) return;
          const r = el.getBoundingClientRect();
          anchors[i + 1] = r.top + y + r.height / 2 - vh / 2;
        });
      };

      let lastKey = "";
      let lastStage = -1;
      let lastReached = -1;

      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;

      const targetT = () => {
        const y = window.scrollY;

        // t: 0 at pin start, k when Stage k's description is centred
        let t = 0;
        if (y >= anchors[4]) {
          t = 4;
        } else if (y > anchors[0]) {
          for (let k = 1; k <= 4; k++) {
            if (y <= anchors[k]) {
              const span = anchors[k] - anchors[k - 1] || 1;
              t = k - 1 + (y - anchors[k - 1]) / span;
              break;
            }
          }
        }
        return t;
      };

      // The story follows the scroll through a short ease, so wheel notches
      // and trackpad jumps glide instead of snapping.
      let current = targetT();

      const apply = (t: number) => {
        const n = Math.min(3, Math.floor(t));
        const frac = t - n;
        const u = clamp01(frac / SETTLE); // interaction is done at SETTLE

        // Laptop scene (quantised so we only re-render on visible change)
        const key = `${n}:${Math.round(u * 300)}`;
        if (key !== lastKey) {
          lastKey = key;
          setScene({ n, u });
        }

        // Route: follows the settled interaction so the indicator arrives at
        // each milestone as the interaction completes.
        const settled = n + u;
        const cum = cumLengthRef.current;
        const along = Math.min(3, Math.max(0, settled - 1));
        const segIndex = Math.min(2, Math.floor(along));
        const dist =
          cum[segIndex] + (along - segIndex) * (cum[segIndex + 1] - cum[segIndex]);
        const r = cum[3] ? dist / cum[3] : 0;
        const progress = workflowProgressPathRef.current;
        const base = workflowBasePathRef.current;
        const indicator = workflowIndicatorRef.current;

        if (progress && base && indicator && pathLengthRef.current) {
          progress.style.strokeDashoffset = String(1 - r);
          const pt = base.getPointAtLength(dist);
          indicator.setAttribute("cx", String(pt.x));
          indicator.setAttribute("cy", String(pt.y));
          workflowPulseRef.current?.setAttribute("cx", String(pt.x));
          workflowPulseRef.current?.setAttribute("cy", String(pt.y));
        }

        const reached = Math.floor(settled + 0.0001);
        if (reached !== lastReached) {
          lastReached = reached;
          milestoneRefs.current.forEach((m, i) => {
            if (!m) return;
            const on = reached >= i + 1;
            m.setAttribute("fill", on ? "#C6F24E" : "#171D26");
            m.setAttribute(
              "stroke",
              on ? "#C6F24E" : "rgba(255,255,255,0.35)"
            );
          });
        }
      };

      // Each description is emphasised in proportion to how close its centre
      // is to the viewport centre: full emphasis exactly at the centre, easing
      // off either side. It reads the real scroll position, not the eased
      // story value, so it never lags.
      const updateFocus = () => {
        const y = window.scrollY;
        const reach = window.innerHeight * 0.42;
        let nearest = 0;
        let nearestDist = Infinity;

        stageRefs.current.forEach((el, i) => {
          if (!el) return;
          const d = Math.abs(y - anchors[i + 1]);
          const x = clamp01(1 - d / reach);
          const f = x * x * (3 - 2 * x); // smoothstep: flat peak at the centre
          el.style.opacity = String(0.28 + 0.72 * f);
          el.style.transform = `translateY(${((1 - f) * 12).toFixed(2)}px)`;

          const node = milestoneRefs.current[i];
          if (node) node.setAttribute("r", String((7 + 3 * f).toFixed(2)));

          if (d < nearestDist) {
            nearestDist = d;
            nearest = i + 1;
          }
        });

        const active = nearestDist < reach ? nearest : 0;
        if (active !== lastStage) {
          lastStage = active;
          setActiveStage(active);
        }
      };

      const tick = (_time: number, deltaTime: number) => {
        updateFocus();
        const target = targetT();
        const diff = target - current;
        if (Math.abs(diff) < 0.0003) {
          if (diff !== 0) {
            current = target;
            apply(current);
          }
          return;
        }
        const k = reduceMotion ? 1 : 1 - Math.exp(-deltaTime / 110);
        current += diff * k;
        apply(current);
      };

      const onRefresh = () => {
        measure();
        current = targetT();
        apply(current);
        updateFocus();
      };

      measure();
      apply(current);
      updateFocus();
      gsap.ticker.add(tick);
      window.addEventListener("resize", onRefresh);
      ScrollTrigger.addEventListener("refresh", onRefresh);

      return () => {
        gsap.ticker.remove(tick);
        window.removeEventListener("resize", onRefresh);
        ScrollTrigger.removeEventListener("refresh", onRefresh);
        stageRefs.current.forEach((el) => {
          if (el) {
            el.style.opacity = "";
            el.style.transform = "";
          }
        });
      };
    });

    /* Mobile: no pinning. The laptop shows the finished story and each
       description simply highlights as it passes through the viewport. */
    mm.add("(max-width: 1023px)", () => {
      setDesktop(false);
      setScene({ n: 3, u: 1 });

      const triggers = stageRefs.current.map((stage, index) =>
        stage
          ? ScrollTrigger.create({
              trigger: stage,
              start: "top 65%",
              end: "bottom 35%",
              onEnter: () => setActiveStage(index + 1),
              onEnterBack: () => setActiveStage(index + 1),
            })
          : null
      );

      return () => triggers.forEach((t) => t?.kill());
    });

    return () => mm.revert();
  }, []);

  // On desktop the emphasis is set continuously from scroll (see
  // updateFocus); on mobile it is a simple in-view toggle.
  const stageClass = (index: number) =>
    desktop
      ? ""
      : `transition-[opacity,transform] duration-500 ease-out ${
          activeStage === index + 1
            ? "opacity-100 translate-y-0"
            : "opacity-30 translate-y-2"
        }`;

  return (
    <section
      id="workflow"
      ref={sectionRef}
      className="relative overflow-clip bg-ink text-surface"
    >
      <style>{MOTION_CSS}</style>
      <div className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
        {/* Introduction */}
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
            The workflow
          </p>

          <h2 className="mt-5 max-w-2xl font-display text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            From first message to meaningful resolution.
          </h2>

          <p className="mt-5 max-w-xl text-sm leading-7 text-surface/65">
            Follow one support conversation as it moves from the incoming queue to an agent-led resolution — with AI assistance and relevant knowledge in context.
          </p>
        </div>

        {/* Interactive workflow */}
        <div ref={workflowTrackRef} className="relative mt-20 lg:mt-24">
          <div
            ref={workflowGridRef}
            className="grid grid-cols-1 gap-14 lg:grid-cols-[1fr_1.35fr_1fr] lg:grid-rows-[50vh_80vh_120vh_100vh_100vh] lg:gap-x-8 lg:gap-y-0"
          >
            {/* Workflow progress path */}
            <svg
              ref={workflowSvgRef}
              className="pointer-events-none absolute inset-0 z-0 hidden h-full w-full overflow-visible lg:block"
              viewBox="0 0 1200 1900"
              preserveAspectRatio="none"
              fill="none"
              aria-hidden="true"
            >
              <path
                ref={workflowBasePathRef}
                d="M 145 210 C 330 210, 390 370, 600 440 C 810 510, 870 650, 1055 650 C 870 650, 810 850, 600 990 C 390 1130, 330 1320, 145 1320 C 330 1320, 390 1510, 600 1650 C 810 1790, 870 1800, 1055 1800"
                stroke="rgba(255,255,255,0.13)"
                strokeWidth="2"
                strokeLinecap="round"
              />

              <path
                ref={workflowProgressPathRef}
                d="M 145 210 C 330 210, 390 370, 600 440 C 810 510, 870 650, 1055 650 C 870 650, 810 850, 600 990 C 390 1130, 330 1320, 145 1320 C 330 1320, 390 1510, 600 1650 C 810 1790, 870 1800, 1055 1800"
                stroke="#C6F24E"
                strokeWidth="3"
                strokeLinecap="round"
                pathLength="1"
                strokeDasharray="1"
                strokeDashoffset="1"
                style={{ filter: "drop-shadow(0 0 6px rgba(198,242,78,0.45))" }}
              />

              {[
                [145, 210],
                [1055, 650],
                [145, 1320],
                [1055, 1800],
              ].map(([cx, cy], index) => (
                <circle
                  key={index}
                  ref={(el) => {
                    milestoneRefs.current[index] = el;
                  }}
                  cx={cx}
                  cy={cy}
                  r="7"
                  fill="#171D26"
                  stroke="rgba(255,255,255,0.35)"
                  strokeWidth="2"
                />
              ))}

              <circle
                ref={workflowPulseRef}
                cx="145"
                cy="210"
                r="6"
                fill="#C6F24E"
                className="rl-ping"
              />
              <circle
                ref={workflowIndicatorRef}
                cx="145"
                cy="210"
                r="6"
                fill="#C6F24E"
                stroke="#171D26"
                strokeWidth="3"
              />
            </svg>

            {/* Central pinned laptop */}
            <div className="relative z-10 flex items-start justify-center lg:col-start-2 lg:row-span-5">
              <div
                ref={laptopPinRef}
                className="mx-auto w-full lg:max-w-[540px] lg:self-start lg:py-8"
              >
                <div className="relative w-full">
                  {/* Lid: brushed-metal edge, black glass bezel, flat screen.
                      The screen stays flat so the UI and cursor stay sharp. */}
                  <div className="rounded-[18px] bg-gradient-to-b from-[#D3D9E0] via-[#9AA4AF] to-[#6E7883] p-[2px] shadow-[0_30px_70px_rgba(0,0,0,0.45)]">
                    <div
                      className="relative aspect-[16/10] overflow-hidden rounded-[16px] bg-[#0A0E13] p-[7px]"
                      role="img"
                      aria-label={`Product demonstration: ${stages[Math.max(0, activeStage - 1)].title}`}
                    >
                      <span
                        aria-hidden="true"
                        className="absolute left-1/2 top-[2.5px] z-20 h-[3px] w-[3px] -translate-x-1/2 rounded-full bg-[#1E2630] ring-1 ring-white/10"
                      />
                      <div className="h-full min-h-0 w-full overflow-hidden rounded-[6px] bg-paper text-ink">
                        <ScaledCanvas scene={scene} desktop={desktop} />
                      </div>
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 z-30 rounded-[16px] bg-gradient-to-br from-white/[0.06] via-transparent to-transparent"
                      />
                    </div>
                  </div>

                  {/* Base: a thin aluminium slab, slightly wider than the lid,
                      with a thumb notch. */}
                  <div
                    aria-hidden="true"
                    className="relative -mx-[3.5%] mt-[1px] h-[11px] rounded-b-[16px] rounded-t-[3px] bg-gradient-to-b from-[#D8DEE5] via-[#A7B0BA] to-[#727C87] shadow-[0_22px_32px_rgba(0,0,0,0.5),0_3px_4px_rgba(0,0,0,0.35)]"
                  >
                    <div className="absolute inset-x-0 top-0 h-px bg-white/60" />
                    <div className="absolute left-1/2 top-0 h-[4px] w-[15%] -translate-x-1/2 rounded-b-[8px] bg-[#6A747F]/80 shadow-[inset_0_1px_1px_rgba(0,0,0,0.35)]" />
                    <div className="absolute inset-y-0 left-0 w-[3%] rounded-bl-[16px] bg-gradient-to-r from-black/15 to-transparent" />
                    <div className="absolute inset-y-0 right-0 w-[3%] rounded-br-[16px] bg-gradient-to-l from-black/15 to-transparent" />
                  </div>

                  {/* Table shadow */}
                  <div
                    aria-hidden="true"
                    className="mx-auto mt-1 hidden h-6 w-[84%] rounded-[50%] bg-black/55 blur-2xl lg:block"
                  />
                </div>
              </div>
            </div>

            {/* Stage 01 */}
            <div
              ref={(el) => {
                stageRefs.current[0] = el;
              }}
              className={`relative z-10 flex min-h-[280px] flex-col justify-center lg:col-start-1 lg:row-start-2 ${stageClass(0)}`}
            >
              <div className="max-w-sm lg:pl-10">
                <p className="font-mono text-xs text-accent">
                  {stages[0].number} / {stages[0].tag}
                </p>
                <h3 className="mt-4 font-display text-2xl font-semibold">
                  {stages[0].title}
                </h3>
                <p className="mt-3 text-sm leading-7 text-surface/60">
                  {stages[0].description}
                </p>
              </div>
            </div>

            {/* Stage 02 */}
            <div
              ref={(el) => {
                stageRefs.current[1] = el;
              }}
              className={`relative z-10 flex min-h-[280px] flex-col justify-center lg:col-start-3 lg:row-start-3 lg:text-right ${stageClass(1)}`}
            >
              <div className="max-w-sm lg:ml-auto lg:pr-10">
                <p className="font-mono text-xs text-accent">
                  {stages[1].number} / {stages[1].tag}
                </p>
                <h3 className="mt-4 font-display text-2xl font-semibold">
                  {stages[1].title}
                </h3>
                <p className="mt-3 text-sm leading-7 text-surface/60">
                  {stages[1].description}
                </p>
              </div>
            </div>

            {/* Stage 03 */}
            <div
              ref={(el) => {
                stageRefs.current[2] = el;
              }}
              className={`relative z-10 flex min-h-[280px] flex-col justify-center lg:col-start-1 lg:row-start-4 ${stageClass(2)}`}
            >
              <div className="max-w-sm lg:pl-10">
                <p className="font-mono text-xs text-accent">
                  {stages[2].number} / {stages[2].tag}
                </p>
                <h3 className="mt-4 font-display text-2xl font-semibold">
                  {stages[2].title}
                </h3>
                <p className="mt-3 text-sm leading-7 text-surface/60">
                  {stages[2].description}
                </p>
              </div>
            </div>

            {/* Stage 04 */}
            <div
              ref={(el) => {
                stageRefs.current[3] = el;
              }}
              className={`relative z-10 flex min-h-[280px] flex-col justify-center lg:col-start-3 lg:row-start-5 lg:text-right ${stageClass(3)}`}
            >
              <div className="max-w-sm lg:ml-auto lg:pr-10">
                <p className="font-mono text-xs text-accent">
                  {stages[3].number} / {stages[3].tag}
                </p>
                <h3 className="mt-4 font-display text-2xl font-semibold">
                  {stages[3].title}
                </h3>
                <p className="mt-3 text-sm leading-7 text-surface/60">
                  {stages[3].description}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}