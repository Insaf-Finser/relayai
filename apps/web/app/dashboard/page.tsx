
"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth-context";
import type { Conversation } from "../../lib/types";
import { useSocket } from "../../lib/socket-context";
import WorkspaceShell from "../components/workspace-shell";


type Agent = {
  id: string;
  name: string;
  email: string;
  role: "AGENT";
};



function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatStatus(status: Conversation["status"]) {
  switch (status) {
    case "OPEN":
      return "Open";
    case "IN_PROGRESS":
      return "In progress";
    case "RESOLVED":
      return "Resolved";
    case "REJECTED":
      return "Rejected";
  }
}

export default function DashboardPage() {
    const router = useRouter();
    const { token, user, isAuthLoading } = useAuth();

    const { unreadCounts, totalUnread } = useSocket();

    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [queue, setQueue] = useState<Conversation[]>([]);
    const [loading, setLoading] = useState(true);
    const [queueLoading, setQueueLoading] = useState(false);
    const [error, setError] = useState("");
    const [queueError, setQueueError] = useState("");
    const [refreshKey, setRefreshKey] = useState(0);
    const [claimingId, setClaimingId] = useState<string | null>(null);
    const [claimError, setClaimError] = useState("");

    const [subject, setSubject] = useState("");

    const [description, setDescription] = useState("");
    const [creating, setCreating] = useState(false);
    const [createError, setCreateError] = useState("");
    const [createSuccess, setCreateSuccess] = useState("");
    const [agents, setAgents] = useState<Agent[]>([]);
    const [agentsLoading, setAgentsLoading] = useState(false);
    const [agentsError, setAgentsError] = useState("");
    const [assigningId, setAssigningId] = useState<string | null>(null);
    const [assignmentErrors, setAssignmentErrors] = useState<
        Record<string, string>
    >({});



  useEffect(() => {
    if (isAuthLoading) return;

    if (!token || !user) {
      router.replace("/login");
    }
  }, [isAuthLoading, token, user, router]);

  const loadConversations = useCallback(async () => {
    if (!token) return;

    setLoading(true);
    setError("");

    try {
      const data = await api<Conversation[]>("/conversations", {
        method: "GET",
        token,
      });
      setConversations(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load conversations.",
      );
    } finally {
      setLoading(false);
    }
  }, [token]);



  const loadAgents = useCallback(async () => {
  if (!token || user?.role !== "ADMIN") return;

  setAgentsLoading(true);
  setAgentsError("");

  try {
    const data = await api<Agent[]>("/users", {
      method: "GET",
      token,
    });

    setAgents(data.filter((item) => item.role === "AGENT"));
  } catch (err) {
    setAgentsError(
      err instanceof Error ? err.message : "Could not load agents.",
    );
  } finally {
    setAgentsLoading(false);
  }
}, [token, user?.role]);

  const loadQueue = useCallback(async () => {
    if (!token || user?.role !== "AGENT") return;

    setQueueLoading(true);
    setQueueError("");

    try {
      const data = await api<Conversation[]>(
        "/conversations/queue/unassigned",
        {
          method: "GET",
          token,
        },
      );
      setQueue(data);
    } catch (err) {
      setQueueError(
        err instanceof Error ? err.message : "Could not load the inbox queue.",
      );
    } finally {
      setQueueLoading(false);
    }
  }, [token, user?.role]);

  useEffect(() => {
    if (!token || !user) return;

    void loadConversations();

    if (user.role === "AGENT") {
      void loadQueue();
    }

    if (user.role === "ADMIN") {
        void loadAgents();
    }

  }, [
  token,
  user,
  refreshKey,
  loadConversations,
  loadQueue,
  loadAgents,
]);

  async function handleCreateConversation(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    const cleanSubject = subject.trim();
    const cleanDescription = description.trim();

    setCreateError("");
    setCreateSuccess("");

    if (cleanSubject.length < 3 || cleanSubject.length > 150) {
      setCreateError("Subject must be between 3 and 150 characters.");
      return;
    }

    if (cleanDescription.length < 5 || cleanDescription.length > 5000) {
      setCreateError("Description must be between 5 and 5000 characters.");
      return;
    }

    if (!token) {
      setCreateError("Your session has expired. Please log in again.");
      return;
    }

    setCreating(true);

    try {
      await api<Conversation>("/conversations", {
        method: "POST",
        token,
        body: {
          subject: cleanSubject,
          description: cleanDescription,
        },
      });

      setSubject("");
      setDescription("");
      setCreateSuccess("Conversation created successfully.");
      setRefreshKey((value) => value + 1);
    } catch (err) {
      setCreateError(
        err instanceof Error
          ? err.message
          : "Could not create the conversation.",
      );
    } finally {
      setCreating(false);
    }
  }


  async function handleClaim(conversationId: string) {
    if (!token) return;

    setClaimingId(conversationId);
    setClaimError("");

    try {
      await api<Conversation>(`/conversations/${conversationId}/claim`, {
        method: "POST",
        token,
      });

      // move to the claimed conversation
      router.push(`/conversations/${conversationId}`);
    } catch (err) {
      setClaimError(
        err instanceof Error
          ? err.message
          : "Could not claim this conversation.",
      );

      // Another agent may have claimed it first.
      setRefreshKey((value) => value + 1);
    } finally {
      setClaimingId(null);
    }
  }

  async function handleAssign(
    conversationId: string,
    agentId: string,
    ) {
    if (!token || !agentId) return;

    setAssigningId(conversationId);

    setAssignmentErrors((current) => {
        const next = { ...current };
        delete next[conversationId];
        return next;
    });

    try {
        await api<Conversation>(
        `/conversations/${encodeURIComponent(conversationId)}/assign`,
        {
            method: "PATCH",
            token,
            body: { agentId },
        },
        );

        setRefreshKey((value) => value + 1);
    } catch (err) {
        setAssignmentErrors((current) => ({
        ...current,
        [conversationId]:
            err instanceof Error ? err.message : "Assignment failed.",
        }));
    } finally {
        setAssigningId(null);
    }
    }



  if (isAuthLoading || !token || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-paper">
        <p className="text-sm text-text-muted">
          Checking your session...
        </p>
      </main>
    );
  }

  const isCustomer = user.role === "CUSTOMER";
  const isAgent = user.role === "AGENT";
  const isAdmin = user.role === "ADMIN";

    return (
      <WorkspaceShell
        title={
          isCustomer
            ? "My conversations"
            : isAgent
              ? "Agent inbox"
              : "Conversation overview"
        }
        description={
          isCustomer
            ? "Create a support request and keep track of every conversation with our team."
            : isAgent
              ? "Review incoming requests, manage your assigned conversations, and help customers move forward."
              : "Monitor support activity and manage conversation assignments across the team."
        }
      >
        {totalUnread > 0 && (
          <div
            role="status"
            className="mb-6 flex items-center gap-3 border-l-2 border-ai bg-surface px-4 py-3"
          >
            <span className="size-2 shrink-0 rounded-full bg-ai" />
            <p className="text-sm text-text-muted">
              <span className="font-semibold tabular-nums text-ink">
                {totalUnread}
              </span>{" "}
              unread {totalUnread === 1 ? "message" : "messages"} across your conversations
            </p>
          </div>
        )}

        {isCustomer && (
          <section className="mb-8 overflow-hidden rounded-(--radius-panel) border border-line bg-surface">
            <div className="grid lg:grid-cols-[0.8fr_1.2fr]">
              <div className="flex flex-col justify-between border-b border-line bg-ink p-6 text-paper sm:p-8 lg:border-b-0 lg:border-r">
                <div>
                  <div className="mb-8 flex items-center gap-2">
                    <span className="flex size-7 items-center justify-center rounded-sm bg-accent text-xs font-bold text-ink">
                      01
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-[0.16em] text-white/65">
                      New request
                    </span>
                  </div>

                  <h2 className="max-w-sm font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
                    What can we help you solve?
                  </h2>

                  <p className="mt-4 max-w-sm text-sm leading-6 text-white/65">
                    Tell us what happened. Your request will be added to your
                    conversations so you can follow its progress.
                  </p>
                </div>

                <div className="mt-10 flex items-center gap-3 border-t border-white/15 pt-5">
                  <span className="relative flex size-2.5">
                    <span className="absolute inline-flex size-full rounded-full bg-accent opacity-40" />
                    <span className="relative inline-flex size-2.5 rounded-full bg-accent" />
                  </span>
                  <span className="text-xs text-white/65">
                    Your support history stays in one place.
                  </span>
                </div>
              </div>

              <div className="p-6 sm:p-8">
                <div className="mb-6">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text-subtle">
                    Describe your issue
                  </p>
                  <p className="mt-2 text-sm leading-6 text-text-muted">
                    Include enough detail to help the team understand what you need.
                  </p>
                </div>

                <form onSubmit={handleCreateConversation} className="space-y-5">
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <label
                        htmlFor="conversation-subject"
                        className="text-sm font-medium text-ink"
                      >
                        Subject
                      </label>
                      <span className="text-xs tabular-nums text-text-subtle">
                        {subject.length}/150
                      </span>
                    </div>

                    <input
                      id="conversation-subject"
                      name="subject"
                      type="text"
                      required
                      minLength={3}
                      maxLength={150}
                      value={subject}
                      onChange={(event) => setSubject(event.target.value)}
                      placeholder="e.g. I can't access my account"
                      className="w-full rounded-(--radius-control) border border-line bg-paper px-4 py-3 text-sm text-ink outline-none transition-colors placeholder:text-text-subtle hover:border-text-subtle focus:border-ai focus:ring-2 focus:ring-(--ai)/15"
                    />
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <label
                        htmlFor="conversation-description"
                        className="text-sm font-medium text-ink"
                      >
                        Description
                      </label>
                      <span className="text-xs tabular-nums text-text-subtle">
                        {description.length}/5000
                      </span>
                    </div>

                    <textarea
                      id="conversation-description"
                      name="description"
                      required
                      minLength={5}
                      maxLength={5000}
                      rows={6}
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      placeholder="Explain what happened, what you expected, and what help you need..."
                      className="w-full resize-y rounded-(--radius-control) border border-line bg-paper px-4 py-3 text-sm leading-6 text-ink outline-none transition-colors placeholder:text-text-subtle hover:border-text-subtle focus:border-ai focus:ring-2 focus:ring-(--ai)/15"
                    />
                  </div>

                  {createError && (
                    <p
                      role="alert"
                      className="border-l-2 border-danger bg-(--danger)/5 px-3 py-2 text-sm text-danger"
                    >
                      {createError}
                    </p>
                  )}

                  {createSuccess && (
                    <p
                      role="status"
                      className="border-l-2 border-live bg-(--live)/5 px-3 py-2 text-sm text-live"
                    >
                      {createSuccess}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
                    <p className="max-w-xs text-xs leading-5 text-text-subtle">
                      Subject: 3–150 characters. Description: 5–5,000 characters.
                    </p>

                    <button
                      type="submit"
                      disabled={
                        creating ||
                        !subject.trim() ||
                        !description.trim()
                      }
                      className="inline-flex min-h-11 items-center justify-center gap-3 rounded-(--radius-control) bg-ink px-5 py-3 text-sm font-semibold text-paper transition-colors hover:bg-ai disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {creating ? "Creating..." : "Create conversation"}
                      {!creating && <span aria-hidden="true">↗</span>}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </section>
        )}



        {isAgent && (
          <section className="mt-10">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-subtle)]">
                  Incoming work / 01
                </p>
                <h2 className="font-display text-2xl font-semibold tracking-tight text-[var(--ink)]">
                  Unassigned queue
                </h2>
                <p className="mt-1 text-sm text-[var(--text-muted)]">
                  Open requests waiting for an agent.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setRefreshKey((value) => value + 1)}
                disabled={queueLoading || loading}
                className="interactive inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--paper)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span aria-hidden="true">↻</span>
                {queueLoading ? "Refreshing..." : "Refresh inbox"}
              </button>
            </div>

            <div className="overflow-hidden rounded-[var(--radius-panel)] border border-[var(--line)] bg-[var(--surface)]">
              <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-3">
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  Waiting to be claimed
                </span>
                <span className="font-mono text-xs tabular-nums text-[var(--text-subtle)]">
                  {queue.length.toString().padStart(2, "0")}
                </span>
              </div>

              {claimError && (
                <p
                  role="alert"
                  className="border-b border-[var(--line)] bg-[var(--paper)] px-5 py-3 text-sm text-[var(--warning)]"
                >
                  {claimError}
                </p>
              )}

              {queueLoading && (
                <p className="px-5 py-8 text-sm text-[var(--text-muted)]">
                  Loading queue...
                </p>
              )}

              {!queueLoading && queueError && (
                <div role="alert" className="px-5 py-6">
                  <p className="text-sm text-[var(--danger)]">{queueError}</p>
                  <button
                    type="button"
                    onClick={() => setRefreshKey((value) => value + 1)}
                    className="mt-3 text-sm font-semibold text-[var(--ink)] underline underline-offset-4"
                  >
                    Try again
                  </button>
                </div>
              )}

              {!queueLoading && !queueError && queue.length === 0 && (
                <div className="px-5 py-10">
                  <p className="text-sm font-medium text-[var(--ink)]">
                    The queue is clear.
                  </p>
                  <p className="mt-1 text-sm text-[var(--text-muted)]">
                    New unassigned conversations will appear here.
                  </p>
                </div>
              )}

              {!queueLoading && !queueError && queue.length > 0 && (
                <ul className="divide-y divide-[var(--line)]">
                  {queue.map((conversation, index) => (
                    <li
                      key={conversation.id}
                      className="flex flex-col gap-4 px-5 py-5 transition-colors hover:bg-[var(--paper)] sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-start gap-4">
                        <span className="mt-0.5 font-mono text-xs tabular-nums text-[var(--text-subtle)]">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <div className="min-w-0">
                          <h3 className="wrap-break-word font-semibold text-[var(--ink)]">
                            {conversation.subject}
                          </h3>
                          <p className="mt-1 text-sm text-[var(--text-muted)]">
                            {conversation.customer?.name ?? "Unknown customer"}
                          </p>
                          <p className="mt-2 text-xs text-[var(--text-subtle)]">
                            Received {formatDate(conversation.createdAt)}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleClaim(conversation.id)}
                        disabled={claimingId !== null}
                        className="interactive inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--ink)] px-5 text-sm font-semibold text-[var(--paper)] transition-colors hover:bg-[var(--text-muted)] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {claimingId === conversation.id
                          ? "Claiming..."
                          : "Claim conversation"}
                        <span aria-hidden="true">↗</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        <section className="mt-12">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-subtle)]">
                Conversation history / 02
              </p>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-[var(--ink)]">
                {isCustomer
                  ? "Your support requests"
                  : isAgent
                    ? "My assigned conversations"
                    : "All conversations"}
              </h2>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                {conversations.length} conversation
                {conversations.length === 1 ? "" : "s"}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setRefreshKey((value) => value + 1)}
              disabled={loading}
              className="interactive inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--paper)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span aria-hidden="true">↻</span>
              {loading ? "Loading..." : "Refresh"}
            </button>
          </div>

          <div className="overflow-hidden rounded-[var(--radius-panel)] border border-[var(--line)] bg-[var(--surface)]">
            {loading && (
              <p className="px-5 py-10 text-sm text-[var(--text-muted)]">
                Loading conversations...
              </p>
            )}

            {!loading && error && (
              <div role="alert" className="px-5 py-6">
                <p className="text-sm text-[var(--danger)]">{error}</p>
                <button
                  type="button"
                  onClick={() => setRefreshKey((value) => value + 1)}
                  className="mt-3 text-sm font-semibold text-[var(--ink)] underline underline-offset-4"
                >
                  Try again
                </button>
              </div>
            )}

            {!loading && !error && conversations.length === 0 && (
              <div className="px-5 py-10">
                <p className="text-sm font-medium text-[var(--ink)]">
                  No conversations yet.
                </p>
                <p className="mt-1 text-sm text-[var(--text-muted)]">
                  {isAgent
                    ? "You have no assigned conversations yet. Claim one from the queue above."
                    : isCustomer
                      ? "Create a support request above to get started."
                      : "There are no conversations to display."}
                </p>
              </div>
            )}

            {!loading && !error && conversations.length > 0 && (
              <ul className="divide-y divide-[var(--line)]">
                {conversations.map((conversation, index) => {
                  const unread = unreadCounts[conversation.id] ?? 0;

                  const statusStyle = {
                    OPEN: "border-[var(--warning)]/30 bg-[var(--warning)]/10 text-[var(--warning)]",
                    IN_PROGRESS: "border-[var(--ai)]/25 bg-[var(--ai)]/10 text-[var(--ai)]",
                    RESOLVED: "border-[var(--live)]/25 bg-[var(--live)]/10 text-[var(--live)]",
                    REJECTED: "border-[var(--danger)]/25 bg-[var(--danger)]/10 text-[var(--danger)]",
                  }[conversation.status];

                  return (
                    <li
                      key={conversation.id}
                      className="px-5 py-5 transition-colors hover:bg-[var(--paper)]"
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex min-w-0 items-start gap-4">
                          <span className="mt-1 font-mono text-xs tabular-nums text-[var(--text-subtle)]">
                            {String(index + 1).padStart(2, "0")}
                          </span>

                          <div className="min-w-0">
                            <h3 className="wrap-break-word font-semibold text-[var(--ink)]">
                              <Link
                                href={`/conversations/${conversation.id}`}
                                className="rounded-sm transition-colors hover:text-[var(--ai)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ai)]"
                              >
                                {conversation.subject}
                              </Link>
                            </h3>

                            {isAdmin && (
                              <p className="mt-1 text-sm text-[var(--text-muted)]">
                                Customer: {conversation.customer?.name ?? "Unknown"}
                              </p>
                            )}

                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-subtle)]">
                              <span>{formatDate(conversation.createdAt)}</span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {conversation._count?.messages ?? 0} messages
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                          <span
                            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${statusStyle}`}
                          >
                            <span
                              className="size-1.5 rounded-full bg-current"
                              aria-hidden="true"
                            />
                            {formatStatus(conversation.status)}
                          </span>

                          {unread > 0 && (
                            <span
                              className="inline-flex min-h-6 min-w-6 items-center justify-center rounded-full bg-[var(--ink)] px-2 text-xs font-semibold tabular-nums text-[var(--paper)]"
                              aria-label={`${unread} unread messages`}
                            >
                              {unread}
                            </span>
                          )}
                        </div>
                      </div>

                      {isAdmin && (
                        <div className="mt-4 border-t border-[var(--line)] pt-4">
                          <label
                            htmlFor={`agent-${conversation.id}`}
                            className="mb-2 block text-xs font-semibold text-[var(--text-muted)]"
                          >
                            Assign agent
                          </label>

                          {agentsError && (
                            <p role="alert" className="mb-2 text-sm text-[var(--danger)]">
                              Could not load agents: {agentsError}
                            </p>
                          )}

                          <select
                            id={`agent-${conversation.id}`}
                            value={conversation.assignedAgentId ?? ""}
                            disabled={assigningId === conversation.id || agentsLoading}
                            onChange={(event) => {
                              const agentId = event.target.value;
                              if (agentId) {
                                void handleAssign(conversation.id, agentId);
                              }
                            }}
                            className="interactive min-h-10 w-full max-w-sm rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] outline-none transition-colors focus:border-[var(--ai)] focus:ring-2 focus:ring-[var(--ai)]/15 disabled:opacity-50"
                          >
                            <option value="" disabled>
                              Select an agent
                            </option>
                            {agents.map((agent) => (
                              <option key={agent.id} value={agent.id}>
                                {agent.name} ({agent.email})
                              </option>
                            ))}
                          </select>

                          {assigningId === conversation.id && (
                            <p className="mt-2 text-xs text-[var(--text-muted)]">
                              Assigning...
                            </p>
                          )}

                          {assignmentErrors[conversation.id] && (
                            <p role="alert" className="mt-2 text-xs text-[var(--danger)]">
                              {assignmentErrors[conversation.id]}
                            </p>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

      </WorkspaceShell>
  );
}
