"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { ADMIN_ROWS, SCENARIO, type Status } from "../demo-data";
import { useProgress } from "../progress";
import StageShell from "./StageShell";
import { ActionButton, AppWindow, StatusChip } from "./ui";

/*
  Admin stage. Only capabilities that exist in the web app: see every
  conversation, open any of them, assign an unassigned request to an agent
  (an agent can hold three active conversations) and change a conversation's
  status. There are no analytics, settings or user screens, so none are shown.
*/

type State = {
  opened: boolean;
  alexAgent: string | null;
  mayaStatus: Status;
};

const INITIAL: State = { opened: false, alexAgent: null, mayaStatus: "IN_PROGRESS" };

export default function AdminStage() {
  const { completeStage } = useProgress();
  const [state, setState] = useState<State>(INITIAL);
  const [choice, setChoice] = useState("");

  const assigned = state.alexAgent !== null;
  const resolved = state.mayaStatus === "RESOLVED";
  const allDone = state.opened && assigned && resolved;

  useEffect(() => {
    if (allDone) completeStage("admin");
  }, [allDone, completeStage]);

  // Active conversations Sam holds right now (Open or In progress).
  const samActive =
    (state.mayaStatus === "IN_PROGRESS" ? 1 : 0) + (assigned ? 1 : 0);

  function replay() {
    setState(INITIAL);
    setChoice("");
  }

  return (
    <StageShell
      stageId="admin"
      onReplay={replay}
      steps={[
        { id: "open", label: "Open Maya\u2019s conversation from the overview", done: state.opened },
        { id: "assign", label: "Assign Alex Lee\u2019s unassigned request to Sam", done: assigned },
        { id: "resolve", label: "Resolve Maya\u2019s conversation", done: resolved },
      ]}
    >
      <AppWindow title="Conversation overview" role="Admin · Priya">
        <div className="p-5 sm:p-6">
          <h3 className="font-display text-xl font-semibold">All conversations</h3>
          <p className="mt-1 text-sm text-text-muted">
            Admins see every conversation, not only their own.
          </p>

          <ul className="mt-5 divide-y divide-line rounded-[var(--radius-control)] border border-line">
            {ADMIN_ROWS.map((row) => {
              const isMaya = row.id === "ns-2048";
              const isAlex = row.id === "alex";
              const status: Status = isMaya
                ? state.mayaStatus
                : isAlex && assigned
                  ? "IN_PROGRESS"
                  : row.status;
              const agent = isAlex ? state.alexAgent : row.agent;

              return (
                <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{row.name}</p>
                    <p className="truncate text-xs text-text-muted">{row.subject}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <StatusChip status={status} />
                    <span className="min-w-20 text-xs text-text-muted">
                      {agent ? `Agent: ${agent}` : "Unassigned"}
                    </span>
                    {isMaya && (
                      <ActionButton
                        variant="secondary"
                        onClick={() => setState((current) => ({ ...current, opened: true }))}
                        className="!min-h-9"
                      >
                        {state.opened ? "Opened" : "Open conversation"}
                      </ActionButton>
                    )}
                    {isAlex && !assigned && (
                      <div className="flex items-center gap-2">
                        <label htmlFor="assign-agent" className="sr-only">
                          Agent to assign
                        </label>
                        <select
                          id="assign-agent"
                          value={choice}
                          onChange={(event) => setChoice(event.target.value)}
                          className="min-h-9 rounded-[var(--radius-control)] border border-line bg-surface px-2 text-xs"
                        >
                          <option value="">Choose agent</option>
                          <option value="Sam">Sam</option>
                        </select>
                        <ActionButton
                          disabled={!choice}
                          onClick={() => setState((current) => ({ ...current, alexAgent: choice }))}
                          className="!min-h-9"
                        >
                          Assign
                        </ActionButton>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          <p className="mt-3 text-xs text-text-muted">
            Sam holds {samActive} of 3 active conversations. The product blocks
            an assignment that would go past three.
          </p>

          <AnimatePresence>
            {state.opened && (
              <motion.div
                key="thread"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="mt-6 rounded-[var(--radius-panel)] border border-line bg-paper/60 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{SCENARIO.subject}</p>
                    <p className="text-[11px] text-text-subtle">
                      Maya Chen · Assigned to Sam
                    </p>
                  </div>
                  <StatusChip status={state.mayaStatus} />
                </div>
                <div className="mt-3 space-y-2 text-sm leading-6">
                  <p className="rounded-lg border border-line bg-surface px-3 py-2">
                    <span className="text-[11px] font-semibold text-text-subtle">Maya</span>
                    <br />
                    {SCENARIO.description}
                  </p>
                  <p className="rounded-lg bg-ink px-3 py-2 text-surface">
                    <span className="text-[11px] font-semibold opacity-70">Sam</span>
                    <br />
                    {SCENARIO.agentReply}
                  </p>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  {state.mayaStatus === "IN_PROGRESS" ? (
                    <ActionButton
                      onClick={() => setState((current) => ({ ...current, mayaStatus: "RESOLVED" }))}
                    >
                      Resolve conversation
                    </ActionButton>
                  ) : (
                    <ActionButton
                      variant="secondary"
                      onClick={() => setState((current) => ({ ...current, mayaStatus: "IN_PROGRESS" }))}
                    >
                      Reopen and work
                    </ActionButton>
                  )}
                  <p className="text-xs text-text-muted">
                    Status changes are always made by a person.
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </AppWindow>
    </StageShell>
  );
}
