"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { SCENARIO, type Status } from "../demo-data";
import { useProgress } from "../progress";
import StageShell from "./StageShell";
import { ActionButton, AppWindow, StatusChip } from "./ui";

/*
  Customer stage. Mirrors what the real customer dashboard offers: a request
  form (subject 3 to 150 characters, description 5 to 5000), a list of the
  customer's own conversations with their status, and the conversation itself.
  Everything stays in local state.
*/

type State = {
  submitted: boolean;
  subject: string;
  description: string;
  opened: boolean;
  replied: boolean;
};

const INITIAL: State = {
  submitted: false,
  subject: SCENARIO.subject,
  description: SCENARIO.description,
  opened: false,
  replied: false,
};

export default function CustomerStage() {
  const { completeStage } = useProgress();
  const [state, setState] = useState<State>(INITIAL);
  const [subject, setSubject] = useState(SCENARIO.subject);
  const [description, setDescription] = useState(SCENARIO.description);
  const [error, setError] = useState("");
  const [replying, setReplying] = useState(false);
  const timer = useRef<number | null>(null);

  const allDone = state.submitted && state.opened && state.replied;

  useEffect(() => {
    if (allDone) completeStage("customer");
  }, [allDone, completeStage]);

  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, []);

  const status: Status = state.replied ? "IN_PROGRESS" : "OPEN";

  function submit(event: FormEvent) {
    event.preventDefault();
    const cleanSubject = subject.trim();
    const cleanDescription = description.trim();

    if (cleanSubject.length < 3 || cleanSubject.length > 150) {
      setError("Subject must be between 3 and 150 characters.");
      return;
    }
    if (cleanDescription.length < 5 || cleanDescription.length > 5000) {
      setError("Description must be between 5 and 5000 characters.");
      return;
    }

    setError("");
    setState((current) => ({
      ...current,
      submitted: true,
      subject: cleanSubject,
      description: cleanDescription,
    }));
  }

  function showReply() {
    setReplying(true);
    timer.current = window.setTimeout(() => {
      setReplying(false);
      setState((current) => ({ ...current, replied: true }));
    }, 800);
  }

  function replay() {
    if (timer.current) window.clearTimeout(timer.current);
    setReplying(false);
    setError("");
    setSubject(SCENARIO.subject);
    setDescription(SCENARIO.description);
    setState(INITIAL);
  }

  return (
    <StageShell
      stageId="customer"
      onReplay={replay}
      steps={[
        { id: "submit", label: "Submit Maya\u2019s request", done: state.submitted },
        { id: "open", label: "Open the request and read its details", done: state.opened },
        { id: "reply", label: "Receive the agent\u2019s reply", done: state.replied },
      ]}
    >
      <AppWindow title="My conversations" role="Customer · Maya Chen">
        <AnimatePresence mode="wait" initial={false}>
          {!state.submitted ? (
            <motion.form
              key="form"
              onSubmit={submit}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-4 p-5 sm:p-6"
              noValidate
            >
              <div>
                <h3 className="font-display text-xl font-semibold">New support request</h3>
                <p className="mt-1 text-sm text-text-muted">
                  The request is filled in for you. Edit it if you like, then submit it.
                </p>
              </div>
              <div>
                <label htmlFor="cust-subject" className="text-sm font-medium">
                  Subject
                </label>
                <input
                  id="cust-subject"
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-[var(--radius-control)] border border-line bg-surface px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="cust-description" className="text-sm font-medium">
                  Description
                </label>
                <textarea
                  id="cust-description"
                  rows={4}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  className="mt-1.5 w-full rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2.5 text-sm leading-6"
                />
              </div>
              {error && (
                <p role="alert" className="text-sm text-danger">
                  {error}
                </p>
              )}
              <ActionButton type="submit">Submit request</ActionButton>
            </motion.form>
          ) : (
            <motion.div
              key="workspace"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.25 }}
              className="grid sm:grid-cols-[240px_minmax(0,1fr)]"
            >
              <div className="border-b border-line p-4 sm:border-b-0 sm:border-r">
                <p className="text-[11px] font-semibold text-text-subtle">
                  Your conversations
                </p>
                <AnimatePresence>
                  <motion.button
                    key="row"
                    type="button"
                    onClick={() =>
                      setState((current) => ({ ...current, opened: true }))
                    }
                    initial={{ opacity: 0, y: -12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    aria-pressed={state.opened}
                    className={`interactive mt-2 w-full rounded-[var(--radius-control)] border p-3 text-left ${
                      state.opened ? "border-ink bg-surface" : "border-line bg-paper hover:border-ink"
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold">
                        {state.subject}
                      </span>
                    </span>
                    <span className="mt-1.5 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-text-subtle">Just now</span>
                      <StatusChip status={status} />
                    </span>
                  </motion.button>
                </AnimatePresence>
                {!state.opened && (
                  <p className="mt-3 text-xs text-text-muted">
                    Select the request to open it.
                  </p>
                )}
              </div>

              <div className="p-5">
                {!state.opened ? (
                  <p className="text-sm text-text-muted">
                    Your request was submitted. Open it from the list to see its details.
                  </p>
                ) : (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25 }}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-display text-xl font-semibold">
                          {state.subject}
                        </h3>
                        <p className="mt-0.5 text-xs text-text-subtle">
                          Support request · Northstar Support
                        </p>
                      </div>
                      <StatusChip status={status} />
                    </div>

                    <div className="mt-5 space-y-4">
                      <div className="flex items-start gap-2">
                        <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-line text-[11px] font-semibold">
                          MC
                        </span>
                        <div className="max-w-[90%]">
                          <p className="mb-1 text-[11px] text-text-subtle">You</p>
                          <p className="rounded-lg rounded-tl-sm border border-line bg-paper px-4 py-3 text-sm leading-6">
                            {state.description}
                          </p>
                        </div>
                      </div>

                      <AnimatePresence>
                        {state.replied && (
                          <motion.div
                            key="reply"
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3 }}
                            className="flex justify-end"
                          >
                            <div className="max-w-[90%]">
                              <p className="mb-1 text-right text-[11px] text-text-subtle">
                                Sam · Support agent
                              </p>
                              <p className="rounded-lg rounded-tr-sm bg-ink px-4 py-3 text-sm leading-6 text-surface">
                                {SCENARIO.agentReply}
                              </p>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {!state.replied && (
                      <div className="mt-6 border-t border-line pt-4">
                        {replying ? (
                          <p role="status" className="text-sm text-text-muted">
                            Sam is replying…
                          </p>
                        ) : (
                          <>
                            <p className="text-sm text-text-muted">
                              No reply yet. In the real product an agent claims the
                              request and answers it. Play that reply here.
                            </p>
                            <div className="mt-3">
                              <ActionButton variant="secondary" onClick={showReply}>
                                Show Sam&rsquo;s reply
                              </ActionButton>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </motion.div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </AppWindow>
    </StageShell>
  );
}
