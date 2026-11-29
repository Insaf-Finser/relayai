"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { SCENARIO, SUGGESTIONS } from "../demo-data";
import { useProgress } from "../progress";
import StageShell from "./StageShell";
import { ActionButton, AppWindow, SampleBadge, StatusChip, Thinking } from "./ui";

/*
  Agent stage. Follows the real agent workflow: unassigned queue, claim (an
  agent can hold three active conversations), then in the conversation an AI
  summary, a first-reply draft or three suggested replies, an editable
  composer and an explicit send. AI output here is scripted sample content.
*/

type Load = "idle" | "loading" | "ready";

type State = {
  claimed: boolean;
  summary: Load;
  suggestions: Load;
  drafting: boolean;
  aiDraft: boolean;
  draft: string;
  sent: boolean;
  sentText: string;
};

const INITIAL: State = {
  claimed: false,
  summary: "idle",
  suggestions: "idle",
  drafting: false,
  aiDraft: false,
  draft: "",
  sent: false,
  sentText: "",
};

const DELAY = 900;

export default function AgentStage() {
  const { completeStage } = useProgress();
  const [state, setState] = useState<State>(INITIAL);
  const timers = useRef<number[]>([]);

  const allDone =
    state.claimed && state.summary === "ready" && state.aiDraft && state.sent;

  useEffect(() => {
    if (allDone) completeStage("agent");
  }, [allDone, completeStage]);

  useEffect(() => {
    const pending = timers;
    return () => {
      pending.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  function later(callback: () => void) {
    timers.current.push(window.setTimeout(callback, DELAY));
  }

  function claim() {
    setState((current) => ({ ...current, claimed: true }));
  }

  function summarize() {
    setState((current) => ({ ...current, summary: "loading" }));
    later(() => setState((current) => ({ ...current, summary: "ready" })));
  }

  function draftFirstReply() {
    setState((current) => ({ ...current, drafting: true }));
    later(() =>
      setState((current) => ({
        ...current,
        drafting: false,
        aiDraft: true,
        draft: SCENARIO.agentReply,
      })),
    );
  }

  function suggest() {
    setState((current) => ({ ...current, suggestions: "loading" }));
    later(() => setState((current) => ({ ...current, suggestions: "ready" })));
  }

  function pick(text: string) {
    setState((current) => ({ ...current, aiDraft: true, draft: text }));
  }

  function send() {
    setState((current) => ({
      ...current,
      sent: true,
      sentText: current.draft.trim(),
      draft: "",
    }));
  }

  function replay() {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    setState(INITIAL);
  }

  const canSend = state.claimed && !state.sent && state.draft.trim().length > 0;

  return (
    <StageShell
      stageId="agent"
      onReplay={replay}
      steps={[
        { id: "claim", label: "Claim Maya\u2019s request from the queue", done: state.claimed },
        { id: "summary", label: "Generate the AI summary", done: state.summary === "ready" },
        { id: "draft", label: "Prepare a draft with AI", done: state.aiDraft },
        { id: "send", label: "Review the draft and send it yourself", done: state.sent },
      ]}
    >
      <AppWindow title="Agent inbox" role="Agent · Sam">
        <AnimatePresence mode="wait" initial={false}>
          {!state.claimed ? (
            <motion.div
              key="queue"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="p-5 sm:p-6"
            >
              <h3 className="font-display text-xl font-semibold">Unassigned queue</h3>
              <p className="mt-1 text-sm text-text-muted">
                Open requests nobody owns yet. Every agent sees the same queue.
              </p>
              <motion.div
                initial={{ opacity: 0, y: -14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.1 }}
                className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border border-line bg-paper p-4"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{SCENARIO.subject}</p>
                  <p className="mt-0.5 text-xs text-text-muted">
                    Maya Chen · Just now
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusChip status="OPEN" />
                  <ActionButton onClick={claim}>Claim conversation</ActionButton>
                </div>
              </motion.div>
            </motion.div>
          ) : (
            <motion.div
              key="workspace"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.25 }}
              className="flex flex-col"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold">{SCENARIO.subject}</h3>
                  <p className="text-[11px] text-text-subtle">
                    Maya Chen · Assigned to you · 1 of 3 active conversations
                  </p>
                </div>
                <StatusChip status="IN_PROGRESS" />
              </div>

              <div className="space-y-4 p-5">
                <div className="flex items-start gap-2">
                  <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-line text-[11px] font-semibold">
                    MC
                  </span>
                  <p className="max-w-[90%] rounded-lg rounded-tl-sm border border-line bg-paper px-4 py-3 text-sm leading-6">
                    {SCENARIO.description}
                  </p>
                </div>

                <AnimatePresence>
                  {state.sent && (
                    <motion.div
                      key="sent"
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3 }}
                      className="flex justify-end"
                    >
                      <p className="max-w-[90%] rounded-lg rounded-tr-sm bg-ink px-4 py-3 text-sm leading-6 text-surface">
                        {state.sentText}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>

                {state.sent && (
                  <p className="text-xs text-text-muted">
                    Sent in this sample only. No real message was sent, and the
                    conversation is still In progress: nothing was resolved
                    automatically.
                  </p>
                )}
              </div>

              {!state.sent && (
                <div className="border-t border-line bg-paper/60 p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <ActionButton variant="ai" onClick={summarize} disabled={state.summary !== "idle"}>
                      Summarize conversation
                    </ActionButton>
                    <ActionButton variant="ai" onClick={draftFirstReply} disabled={state.drafting}>
                      Draft first reply
                    </ActionButton>
                    <ActionButton variant="ai" onClick={suggest} disabled={state.suggestions !== "idle"}>
                      Suggest replies
                    </ActionButton>
                    <SampleBadge>Scripted, not live AI</SampleBadge>
                  </div>

                  <div className="mt-4 space-y-3" aria-live="polite">
                    {state.summary === "loading" && <Thinking label="Generating a sample summary…" />}
                    {state.summary === "ready" && (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3 }}
                        className="rounded-[var(--radius-control)] border border-ai/30 bg-ai/5 p-3"
                      >
                        <p className="text-[11px] font-semibold text-ai">AI summary (sample)</p>
                        <p className="mt-1 text-sm leading-6">{SCENARIO.summary}</p>
                      </motion.div>
                    )}
                    {state.drafting && <Thinking label="Drafting a sample reply…" />}
                    {state.suggestions === "loading" && <Thinking label="Generating sample suggestions…" />}
                    {state.suggestions === "ready" && (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3 }}
                        className="grid gap-2 md:grid-cols-3"
                      >
                        {SUGGESTIONS.map((suggestion) => (
                          <button
                            key={suggestion.id}
                            type="button"
                            onClick={() => pick(suggestion.text)}
                            className="interactive rounded-[var(--radius-control)] border border-line bg-surface p-3 text-left hover:border-ai"
                          >
                            <span className="text-[11px] font-semibold text-ai">{suggestion.label}</span>
                            <span className="mt-1 block text-xs leading-5 text-text-muted">{suggestion.text}</span>
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </div>

                  <div className="mt-4">
                    <label htmlFor="agent-draft" className="text-sm font-medium">
                      Reply to Maya
                    </label>
                    <textarea
                      id="agent-draft"
                      rows={3}
                      value={state.draft}
                      onChange={(event) =>
                        setState((current) => ({
                          ...current,
                          draft: event.target.value,
                        }))
                      }
                      placeholder="Write a reply, or prepare a draft with AI and edit it here."
                      className="mt-1.5 w-full rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2.5 text-sm leading-6"
                    />
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-text-muted">
                        AI never sends for you. You review the text and press send.
                      </p>
                      <ActionButton onClick={send} disabled={!canSend}>
                        Send reply
                      </ActionButton>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </AppWindow>
    </StageShell>
  );
}
