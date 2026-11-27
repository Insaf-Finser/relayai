
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "../../../lib/api";
import { useAuth } from "../../../lib/auth-context";
import type {
  Conversation,
  ConversationDetail,
  Message,
  ReplySuggestions,
} from "../../../lib/types";
import { useSocket } from "../../../lib/socket-context";

type ConversationClientProps = {
  conversationId: string;
};

type KnowledgeSearchResult = {
  id: string;
  content: string;
  chunkIndex: number;
  documentId: string;
  documentTitle: string;
  originalName: string;
  distance: number;
};

type KnowledgeAnswerResult = {
  question: string;
  answer: string;
  sources: {
    documentId: string;
    documentTitle: string;
    chunkId: string;
    distance: number;
  }[];
};

function formatMessageTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatConversationStatus(status: Conversation["status"]) {
  switch (status) {
    case "IN_PROGRESS":
      return "In progress";
    case "RESOLVED":
      return "Resolved";
    case "REJECTED":
      return "Rejected";
    default:
      return "Open";
  }
}

function formatConversationTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(new Date(value));
}

export default function ConversationClient({
  conversationId,
}: ConversationClientProps) {
  const router = useRouter();
  const { token, user, logout, isAuthLoading } = useAuth();
  const {
    socket,
    connected,
    unreadCounts,
    setActiveConversationId,
    refreshUnreadCounts,
  } = useSocket();

  const [conversation, setConversation] =
    useState<ConversationDetail | null>(null);
  const currentConversationId = conversation?.id;
  const currentMessageCount = conversation?.messages?.length;
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sendError, setSendError] = useState("");
  const [realtimeStatus, setRealtimeStatus] = useState<
    "connecting" | "connected" | "disconnected"
    >("connecting");
  const [realtimeError, setRealtimeError] = useState("");
  const [presenceByUserId, setPresenceByUserId] = useState<
    Record<string, boolean>
    >({});

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const lastScrolledConversationRef = useRef<string | null>(null);
  const isNearBottomRef = useRef(true);
  const [hasNewMessages, setHasNewMessages] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [reopenMessage, setReopenMessage] = useState("");
  const [requestingReopen, setRequestingReopen] = useState(false);
  const [reopenError, setReopenError] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiAnnouncement, setAiAnnouncement] = useState("");
  const [aiError, setAiError] = useState("");
  const [replySuggestions, setReplySuggestions] =
    useState<ReplySuggestions | null>(null);
  const [showReplySuggestions, setShowReplySuggestions] = useState(false);
  const [selectedSuggestion, setSelectedSuggestion] = useState<
    "direct" | "clarifying" | "empathetic" | null
  >(null);

    // Conversation assistant: summary and contextual knowledge
  const [summary, setSummary] = useState("");
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState("");

  const [knowledgeQuery, setKnowledgeQuery] = useState("");
  const [knowledgeResults, setKnowledgeResults] = useState<
    KnowledgeSearchResult[]
  >([]);
  const [knowledgeLoading, setKnowledgeLoading] = useState(false);
  const [knowledgeError, setKnowledgeError] = useState("");
  const [knowledgeSearched, setKnowledgeSearched] = useState(false);

  const [knowledgeQuestion, setKnowledgeQuestion] = useState("");
  const [knowledgeAnswer, setKnowledgeAnswer] =
    useState<KnowledgeAnswerResult | null>(null);
  const [knowledgeAskLoading, setKnowledgeAskLoading] = useState(false);
  const [knowledgeAskError, setKnowledgeAskError] = useState("");

  const [assistantExpanded, setAssistantExpanded] = useState(false);

    // Conversation switcher data
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [queue, setQueue] = useState<Conversation[]>([]);
  const [inboxLoading, setInboxLoading] = useState(true);
  const [queueLoading, setQueueLoading] = useState(false);
  const [inboxError, setInboxError] = useState("");
  const [queueError, setQueueError] = useState("");
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [claimError, setClaimError] = useState("");

  const [mobileInboxVisible, setMobileInboxVisible] = useState(false);


  const loadInbox = useCallback(async () => {
    if (!token || !user) return;

    setInboxLoading(true);
    setInboxError("");

    try {
      const data = await api<Conversation[]>("/conversations", {
        method: "GET",
        token,
      });

      setConversations(data);
      void refreshUnreadCounts();
    } catch (err) {
      setInboxError(
        err instanceof Error
          ? err.message
          : "Could not load conversations.",
      );
    } finally {
      setInboxLoading(false);
    }
  }, [token, user, refreshUnreadCounts]);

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
        err instanceof Error
          ? err.message
          : "Could not load the unassigned queue.",
      );
    } finally {
      setQueueLoading(false);
    }
  }, [token, user?.role]);


  const handleClaim = async (targetConversationId: string) => {
    if (!token || user?.role !== "AGENT") return;

    setClaimingId(targetConversationId);
    setClaimError("");

    try {
      await api<Conversation>(
        `/conversations/${encodeURIComponent(targetConversationId)}/claim`,
        {
          method: "POST",
          token,
        },
      );

      setMobileInboxVisible(false);
      router.push(`/conversations/${encodeURIComponent(targetConversationId)}`);

      // Refresh the lists independently of the successful claim.
      void Promise.all([loadInbox(), loadQueue()]);
    } catch (err) {
      setClaimError(
        err instanceof Error
          ? err.message
          : "Could not claim this conversation.",
      );

      // Refresh in case another agent claimed it first.
      await Promise.all([loadInbox(), loadQueue()]);
    } finally {
      setClaimingId(null);
    }
  };


  const openConversation = (targetConversationId: string) => {
    setMobileInboxVisible(false);
    router.push(`/conversations/${encodeURIComponent(targetConversationId)}`);
  };

  const backToInbox = () => {
    setMobileInboxVisible(true);
  };

  useEffect(() => {
    if (!token || !user) return;

    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadInbox();

    if (user.role === "AGENT") {
      void loadQueue();
    }
  }, [token, user, loadInbox, loadQueue]);


    useEffect(() => {
        if (!token || !user) return;

        setActiveConversationId(conversationId);

        return () => {
            setActiveConversationId(null);

            // Reset initial scroll tracking when leaving the conversation.
            lastScrolledConversationRef.current = null;
            isNearBottomRef.current = true;
            setHasNewMessages(false);
        };
        }, [
        token,
        user,
        conversationId,
        setActiveConversationId,
    ]);

  useEffect(() => {
    if (isAuthLoading) return;

    if (!token || !user) {
      router.replace("/login");
    }
  }, [isAuthLoading, token, user, router]);

  const loadConversation = useCallback(async () => {
    if (!token || !conversationId) return;

    setLoading(true);
    setError("");

    // Reset chat state before loading, so initial scrolling runs again.
    setConversation(null);
        // Clear assistant results belonging to the previous conversation.
    setSummary("");
    setSummaryError("");
    setSummaryLoading(false);

    setKnowledgeQuery("");
    setKnowledgeResults([]);
    setKnowledgeError("");
    setKnowledgeLoading(false);
    setKnowledgeSearched(false);

    setKnowledgeQuestion("");
    setKnowledgeAnswer(null);
    setKnowledgeAskError("");
    setKnowledgeAskLoading(false);

    setAssistantExpanded(false);
    lastScrolledConversationRef.current = null;
    isNearBottomRef.current = true;
    setHasNewMessages(false);

    try {
      const data = await api<ConversationDetail>(
        `/conversations/${encodeURIComponent(conversationId)}`,
        { token },
      );

      setConversation(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load this conversation.",
      );
    } finally {
      setLoading(false);
    }
  }, [token, conversationId]);

  useEffect(() => {
    if (token && user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void loadConversation();
    }
  }, [token, user, loadConversation]);



useEffect(() => {
  if (!socket || !token || !user || !conversationId) {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRealtimeStatus("disconnected");
    return;
  }

  if (!connected) {
    setRealtimeStatus("disconnected");
    setPresenceByUserId({});
    return;
  }

  let joined = false;

  setRealtimeStatus("connecting");
  setRealtimeError("");
  setPresenceByUserId({});

  const handleJoined = () => {
    joined = true;
    setRealtimeStatus("connected");
    setRealtimeError("");
  };

  const handleDisconnect = () => {
    joined = false;
    setRealtimeStatus("disconnected");
    setPresenceByUserId({});
  };

  const handleConversationError = (payload: {
    message?: string;
  }) => {
    joined = false;
    setRealtimeStatus("disconnected");
    setRealtimeError(
      payload.message ?? "Could not join the conversation room.",
    );
  };

  const handlePresence = (payload: {
    userId?: string;
    online?: boolean;
  }) => {
    if (
      typeof payload.userId !== "string" ||
      typeof payload.online !== "boolean"
    ) {
      return;
    }

    setPresenceByUserId((current) => ({
      ...current,
      [payload.userId!]: payload.online!,
    }));
  };

  const handleNewMessage = (message: Message) => {
  if (!joined) return;

    // Clear suggestions when the customer sends a new message.
  if (
    message.sender.role === "CUSTOMER" ||
    message.senderId === user?.id
  ) {
    setReplySuggestions(null);
    setSelectedSuggestion(null);
    setShowReplySuggestions(false);
    setAiError("");
  }

  const container = messagesContainerRef.current;

  // Capture the reading position before React updates the messages.
  const wasNearBottom = container
    ? container.scrollHeight -
        container.scrollTop -
        container.clientHeight <
      100
    : true;

  isNearBottomRef.current = wasNearBottom;

  setConversation((current) => {
    if (!current) return current;

    if (current.messages.some((item) => item.id === message.id)) {
      return current;
    }

    return {
      ...current,
      messages: [...current.messages, message].sort(
        (a, b) =>
          new Date(a.createdAt).getTime() -
          new Date(b.createdAt).getTime(),
      ),
    };
  });
};

  socket.on("conversation:joined", handleJoined);
  socket.on("disconnect", handleDisconnect);
  socket.on("conversation:error", handleConversationError);
  socket.on("user:presence", handlePresence);
  socket.on("message:new", handleNewMessage);

  socket.emit("conversation:join", { conversationId });


    return () => {
    // Leave the conversation room before removing listeners.
    if (socket.connected && joined) {
        socket.emit("conversation:leave", { conversationId });
    }

    socket.off("conversation:joined", handleJoined);
    socket.off("disconnect", handleDisconnect);
    socket.off("conversation:error", handleConversationError);
    socket.off("user:presence", handlePresence);
    socket.off("message:new", handleNewMessage);
    };

}, [socket, connected, token, user, conversationId]);

    useEffect(() => {
  const container = messagesContainerRef.current;
  if (!container || !currentConversationId) return;

  const isFirstLoad =
    lastScrolledConversationRef.current !== currentConversationId;

  if (isFirstLoad) {
    const frameId = requestAnimationFrame(() => {
      const currentContainer = messagesContainerRef.current;
      if (!currentContainer) return;

      currentContainer.scrollTop = currentContainer.scrollHeight;

      lastScrolledConversationRef.current = currentConversationId;
      isNearBottomRef.current = true;
      setHasNewMessages(false);
    });

    return () => cancelAnimationFrame(frameId);
  }

  if (isNearBottomRef.current) {
    container.scrollTo({
      top: container.scrollHeight,
      behavior: "smooth",
    });

    setHasNewMessages(false);
  } else {
    setHasNewMessages(true);
  }
}, [currentConversationId, currentMessageCount]);

const handleMessagesScroll = () => {
  const container = messagesContainerRef.current;
  if (!container) return;

  const distanceFromBottom =
    container.scrollHeight -
    container.scrollTop -
    container.clientHeight;

  const nearBottom = distanceFromBottom < 100;

  isNearBottomRef.current = nearBottom;

  if (nearBottom) {
    setHasNewMessages(false);
  }
};

  const handleGenerateFirstReply = async () => {
    if (aiLoading) return;
    if (!conversation) return;

    setAiLoading(true);
    setAiAnnouncement("Generating first reply.");
    setAiError("");
    setReplySuggestions(null);
    setSelectedSuggestion(null);

    try {

      if(!token){
        throw new Error("No authentication token available.");
      }

      const draft = await api<string>(
        `/conversations/${conversation.id}/first-reply`,
        {
          method: "POST",
          token,
        },
      );

      setContent(draft);
      setAiAnnouncement("First reply generated and added to the message composer. Review it before sending.");
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : "Unable to generate the first reply.",
      );
      setAiAnnouncement("");
    } finally {
      setAiLoading(false);
    }
  };

  const handleGenerateReplySuggestions = async () => {
    if (aiLoading) return;

    if (!conversation) return;

    setAiLoading(true);
    setAiAnnouncement("Generating reply suggestions.");
    setAiError("");
    setReplySuggestions(null);
    setSelectedSuggestion(null);

    try {
      if (!token) {
        throw new Error("No authentication token available.");
      }

      const suggestions = await api<ReplySuggestions>(
        `/conversations/${conversation.id}/suggest-replies`,
        {
          method: "POST",
          token,
        },
      );

      setReplySuggestions(suggestions);
      setAiAnnouncement("Reply suggestions are ready.");
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : "Unable to generate reply suggestions.",
      );
      setAiAnnouncement("");
    } finally {
      setAiLoading(false);
    }
  };

    const handleGenerateSummary = async () => {
    if (!token || !conversation || summaryLoading) return;

    setSummaryLoading(true);
    setSummaryError("");

    try {
      const result = await api<string>(
        `/conversations/${encodeURIComponent(conversation.id)}/summary`,
        {
          method: "POST",
          token,
        },
      );

      setSummary(result);
    } catch (err) {
      setSummaryError(
        err instanceof Error ? err.message : "Could not generate the summary.",
      );
    } finally {
      setSummaryLoading(false);
    }
  };

    const handleSearchKnowledge = async (query = knowledgeQuery) => {
    const trimmedQuery = query.trim().slice(0, 2000);

    if (!token || !trimmedQuery || knowledgeLoading) return;

    setKnowledgeQuery(trimmedQuery);
    setKnowledgeLoading(true);
    setKnowledgeError("");
    setKnowledgeResults([]);
    setKnowledgeSearched(false);

    try {
      const results = await api<KnowledgeSearchResult[]>(
        "/knowledge-base/search",
        {
          method: "POST",
          token,
          body: { query: trimmedQuery },
        },
      );

      setKnowledgeResults(results);
      setKnowledgeSearched(true);
    } catch (err) {
      setKnowledgeError(
        err instanceof Error
          ? err.message
          : "Could not search the knowledge base.",
      );
    } finally {
      setKnowledgeLoading(false);
    }
  };

  const handleAskKnowledge = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!token || !knowledgeQuestion.trim() || knowledgeAskLoading) return;

    setKnowledgeAskLoading(true);
    setKnowledgeAskError("");
    setKnowledgeAnswer(null);

    try {
      const result = await api<KnowledgeAnswerResult>(
        "/knowledge-base/ask",
        {
          method: "POST",
          token,
          body: { question: knowledgeQuestion.trim() },
        },
      );

      setKnowledgeAnswer(result);
    } catch (err) {
      setKnowledgeAskError(
        err instanceof Error ? err.message : "Could not answer that question.",
      );
    } finally {
      setKnowledgeAskLoading(false);
    }
  };

  async function handleSendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const cleanContent = content.trim();

    if (!cleanContent || !token || sending) return;

    if (cleanContent.length > 5000) {
      setSendError("Messages cannot exceed 5000 characters.");
      return;
    }

    setSending(true);
    setSendError("");

    try {
      const message = await api<Message>(
        `/conversations/${encodeURIComponent(conversationId)}/messages`,
        {
          method: "POST",
          token,
          body: { content: cleanContent },
        },
      );

      setConversation((current) => {
        if (!current) return current;

        // Avoid inserting the same message twice.
        if (current.messages.some((item) => item.id === message.id)) {
          return current;
        }

        return {
          ...current,
          messages: [...current.messages, message],
        };
      });

      if (user?.role === "AGENT") {
        setReplySuggestions(null);
        setSelectedSuggestion(null);
        setShowReplySuggestions(false);
        setAiError("");
      }

      setContent("");

      isNearBottomRef.current = true;
        setHasNewMessages(false);

        requestAnimationFrame(() => {
        const container = messagesContainerRef.current;

        container?.scrollTo({
            top: container.scrollHeight,
            behavior: "smooth",
        });
        });
    } catch (err) {
      setSendError(
        err instanceof Error
          ? err.message
          : "Could not send your message.",
      );
    } finally {
      setSending(false);
    }
  }

  async function handleStatusChange(
    newStatus: ConversationDetail["status"],
    ) {
    if (!token || !conversation || updatingStatus) return;

    setUpdatingStatus(true);
    setStatusError("");

    try {
        const updated = await api<ConversationDetail>(
        `/conversations/${encodeURIComponent(conversationId)}/status`,
        {
            method: "PATCH",
            token,
            body: { status: newStatus },
        },
        );

        setConversation((current) =>
        current ? { ...current, status: updated.status } : current,
        );

        setConversations((current) =>
          current.map((item) =>
            item.id === conversationId
              ? { ...item, status: updated.status }
              : item,
          ),
        );
    } catch (err) {
        setStatusError(
        err instanceof Error
            ? err.message
            : "Could not update conversation status.",
        );
    } finally {
        setUpdatingStatus(false);
    }
    }

    async function handleRequestReopen(
  event: FormEvent<HTMLFormElement>,
) {
  event.preventDefault();

  const cleanMessage = reopenMessage.trim();

  if (!token || !conversation || requestingReopen) return;

  if (!cleanMessage) {
    setReopenError("Please explain why you need this conversation reopened.");
    return;
  }

  if (cleanMessage.length > 1000) {
    setReopenError("The reason cannot exceed 1000 characters.");
    return;
  }

  setRequestingReopen(true);
  setReopenError("");

  try {
    const updated = await api<
    Pick<ConversationDetail, "reopenRequestedAt" | "reopenRequestMessage">
    >(
      `/conversations/${encodeURIComponent(conversationId)}/reopen-request`,
      {
        method: "POST",
        token,
        body: { message: cleanMessage },
      },
    );

    setConversation((current) =>
        current
            ? {
                ...current,
                reopenRequestedAt: updated.reopenRequestedAt,
                reopenRequestMessage: updated.reopenRequestMessage,
            }
            : current,
    );

    setReopenMessage("");
  } catch (err) {
    setReopenError(
      err instanceof Error
        ? err.message
        : "Could not submit your reopening request.",
    );
  } finally {
    setRequestingReopen(false);
  }
}

  function handleLogout() {
    logout();
    router.replace("/login");
  }



  if (isAuthLoading || !token || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-text-muted">
          {isAuthLoading ? "Checking your session..." : "Redirecting to login..."}
        </p>
      </main>
    );
  }

  const canSendMessage =
    conversation !== null &&
    conversation.status === "IN_PROGRESS" &&
    (
      (user.role === "CUSTOMER" &&
        conversation.customerId === user.id) ||
      (user.role === "AGENT" &&
        conversation.assignedAgentId === user.id)
    );

  return (
    <main className="h-dvh overflow-hidden bg-paper p-3 sm:p-5">
      <a
        href="#conversation-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-3 focus:font-medium focus:text-ink focus:shadow-lg"
      >
        Skip to conversation content
      </a>
      <div className="mx-auto flex h-full w-full max-w-[1600px] flex-col">
        <header className="mb-3 flex shrink-0 items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-4">
            <Link
              href="/dashboard"
              className="font-display text-lg font-semibold tracking-tight text-ink"
            >
              RelayAI
            </Link>

            <span className="hidden text-sm text-text-subtle sm:inline">
              / Conversations
            </span>
          </div>

          <div className="flex items-center gap-2">
            {!mobileInboxVisible && (
              <button
                type="button"
                onClick={backToInbox}
                className="rounded-md border border-line px-3 py-2 text-sm font-medium text-ink lg:hidden"
              >
                Inbox
              </button>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="rounded-md border border-line px-3 py-2 text-sm text-text-muted transition-colors hover:bg-surface"
            >
              Log out
            </button>
          </div>
        </header>

        {loading && (
          <div
            role="status"
            className="rounded-xl border border-line bg-surface p-8 text-center text-sm text-text-muted"
          >
            Loading conversation...
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl border border-line bg-surface p-6">
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
            <button
              type="button"
              onClick={() => void loadConversation()}
              className="mt-3 text-sm font-semibold text-ai transition-opacity hover:opacity-75"
            >
              Try again
            </button>
          </div>
        )}

        {mobileInboxVisible && (
          <section
            id="conversation-content"
            tabIndex={-1}
            className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-surface outline-none lg:hidden"
          >
            <div className="border-b border-line p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text-subtle">
                Workspace
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-ink">
                Conversations
              </h2>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              {inboxLoading ? (
                <p className="p-4 text-sm text-text-muted">
                  Loading conversations...
                </p>
              ) : inboxError ? (
                <div className="p-4">
                  <p role="alert" className="text-sm text-danger">
                    {inboxError}
                  </p>
                  <button
                    type="button"
                    onClick={() => void loadInbox()}
                    className="mt-2 text-sm font-semibold text-ai hover:underline"
                  >
                    Try again
                  </button>
                </div>
              ) : conversations.length === 0 ? (
                <p className="p-4 text-sm text-[var(--text-muted)]">
                  No conversations yet.
                </p>
              ) : (
                conversations.map((item) => {
                  const unread = unreadCounts[item.id] ?? 0;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openConversation(item.id)}
                      className="mb-2 w-full rounded-lg border border-[var(--line)] p-4 text-left transition-colors hover:bg-[var(--paper)]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span className="min-w-0 flex-1 text-sm font-semibold text-[var(--ink)]">
                          {item.subject}
                        </span>
                        {unread > 0 && (
                          <span className="rounded-full bg-[var(--ai)] px-2 py-0.5 text-xs font-semibold text-white">
                            {unread}
                          </span>
                        )}
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="text-xs text-[var(--text-muted)]">
                          {formatConversationStatus(item.status)}
                        </span>
                        <span className="text-xs tabular-nums text-[var(--text-subtle)]">
                          {formatConversationTime(item.updatedAt)}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {user.role === "AGENT" && (
              <div className="border-t border-[var(--line)] p-4">
                <h3 className="mb-3 text-sm font-semibold text-[var(--ink)]">
                  Unassigned queue
                </h3>
                {queueLoading ? (
                  <p className="text-sm text-[var(--text-muted)]">Loading queue...</p>
                ) : queueError ? (
                  <div>
                    <p role="alert" className="text-sm text-[var(--danger)]">
                      {queueError}
                    </p>
                    <button
                      type="button"
                      onClick={() => void loadQueue()}
                      className="mt-2 text-sm font-semibold text-[var(--ai)] hover:underline"
                    >
                      Try again
                    </button>
                  </div>
                ) : queue.length === 0 ? (
                  <p className="text-sm text-[var(--text-muted)]">
                    No conversations waiting.
                  </p>
                ) : (
                  <div className="max-h-40 space-y-2 overflow-y-auto">
                    {queue.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-lg border border-[var(--line)] p-3"
                      >
                        <p className="text-sm font-medium text-[var(--ink)]">
                          {item.subject}
                        </p>
                        <button
                          type="button"
                          disabled={claimingId === item.id}
                          onClick={() => void handleClaim(item.id)}
                          className="mt-2 text-sm font-semibold text-[var(--ai)] disabled:opacity-50"
                        >
                          {claimingId === item.id ? "Claiming..." : "Claim conversation"}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {claimError && (
                  <p role="alert" className="mt-2 text-xs text-[var(--danger)]">
                    {claimError}
                  </p>
                )}
              </div>
            )}
          </section>
        )}

        {!mobileInboxVisible && (
          <div
            id="conversation-content"
            tabIndex={-1}
            className="flex min-h-0 flex-1 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-sm outline-none"
          >
            {/* Desktop inbox rail */}
            <aside className="hidden w-[320px] shrink-0 flex-col border-r border-[var(--line)] lg:flex">
              <div className="border-b border-[var(--line)] p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-subtle)]">
                  Workspace
                </p>
                <h2 className="mt-1 font-display text-xl font-semibold text-[var(--ink)]">
                  Conversations
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {conversations.length} accessible conversations
                </p>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto p-2">
                {inboxLoading ? (
                  <p className="p-4 text-sm text-[var(--text-muted)]">
                    Loading conversations...
                  </p>
                ) : inboxError ? (
                  <div className="p-4">
                    <p role="alert" className="text-sm text-[var(--danger)]">
                      {inboxError}
                    </p>
                    <button
                      type="button"
                      onClick={() => void loadInbox()}
                      className="mt-2 text-sm font-semibold text-[var(--ai)] hover:underline"
                    >
                      Try again
                    </button>
                  </div>
                ) : conversations.length === 0 ? (
                  <p className="p-4 text-sm text-[var(--text-muted)]">
                    No conversations yet.
                  </p>
                ) : (
                  conversations.map((item) => {
                    const unread = unreadCounts[item.id] ?? 0;
                    const selected = item.id === conversationId;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openConversation(item.id)}
                        className={`mb-1 w-full rounded-lg border p-3 text-left transition-colors ${
                          selected
                            ? "border-[var(--ai)] bg-[var(--paper)]"
                            : "border-transparent hover:bg-[var(--paper)]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--ink)]">
                            {item.subject}
                          </span>
                          {unread > 0 && (
                            <span className="rounded-full bg-[var(--ai)] px-2 py-0.5 text-[11px] font-semibold text-white">
                              {unread}
                            </span>
                          )}
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="text-xs text-[var(--text-muted)]">
                            {formatConversationStatus(item.status)}
                          </span>
                          <span className="text-xs tabular-nums text-[var(--text-subtle)]">
                            {formatConversationTime(item.updatedAt)}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {user.role === "AGENT" && (
                <div className="border-t border-[var(--line)] p-3">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
                    Unassigned queue
                  </p>
                  {queueLoading ? (
                    <p className="text-xs text-[var(--text-muted)]">Loading queue...</p>
                  ) : queueError ? (
                    <div>
                      <p role="alert" className="text-sm text-[var(--danger)]">
                        {queueError}
                      </p>
                      <button
                        type="button"
                        onClick={() => void loadQueue()}
                        className="mt-2 text-sm font-semibold text-[var(--ai)] hover:underline"
                      >
                        Try again
                      </button>
                    </div>
                  ) : queue.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">
                      No conversations waiting.
                    </p>
                  ) : (
                    <div className="max-h-48 space-y-2 overflow-y-auto">
                      {queue.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-lg border border-[var(--line)] p-2"
                        >
                          <p className="truncate text-sm font-medium text-[var(--ink)]">
                            {item.subject}
                          </p>
                          <button
                            type="button"
                            disabled={claimingId === item.id}
                            onClick={() => void handleClaim(item.id)}
                            className="mt-2 text-xs font-semibold text-[var(--ai)] hover:underline disabled:opacity-50"
                          >
                            {claimingId === item.id ? "Claiming..." : "Claim conversation"}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {claimError && (
                    <p role="alert" className="mt-2 text-xs text-[var(--danger)]">
                      {claimError}
                    </p>
                  )}
                </div>
              )}
            </aside>

            {/* Selected conversation */}
            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">

                {!loading && !error && conversation && (
                  <section className={`flex min-h-0 flex-1 flex-col overflow-hidden bg-surface ${
  user.role !== "CUSTOMER"
    ? assistantExpanded
      ? "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(280px,min(400px,38%))] lg:grid-rows-[auto_minmax(0,1fr)_auto]"
      : "lg:grid lg:grid-cols-[minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)_auto]"
    : ""
}`}>
                    <header className="shrink-0 border-b border-line bg-surface px-5 py-4 sm:px-6 lg:col-start-1 lg:row-start-1">
                      <div className="flex items-start justify-between gap-3">
                        <h1 className="min-w-0 wrap-break-word text-xl font-semibold text-ink">
                          {conversation.subject}
                        </h1>

                        {user.role !== "CUSTOMER" && !assistantExpanded && (
                          <button
                            type="button"
                            onClick={() => setAssistantExpanded(true)}
                            aria-label="Open AI assistant"
                            title="Open AI assistant"
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--surface)] text-lg text-[var(--ai)] transition-colors hover:border-[var(--ai)] hover:bg-[var(--ai)]/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai)]"
                          >
                            ✦
                          </button>
                        )}
                      </div>

                      <div
                        className="mt-2 flex flex-wrap items-center gap-2 text-xs"
                        role="status"
                        aria-live="polite"
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            realtimeStatus === "connected"
                              ? "bg-[var(--live)]"
                              : realtimeStatus === "connecting"
                                ? "bg-[var(--warning)]"
                                : "bg-[var(--danger)]"
                          }`}
                          aria-hidden="true"
                        />
                        <span className="text-[var(--text-muted)]">
                          {realtimeStatus === "connected"
                            ? "Live connection"
                            : realtimeStatus === "connecting"
                              ? "Connecting to live updates..."
                              : "Live updates unavailable"}
                        </span>

                        {realtimeError && (
                          <span className="text-[var(--danger)]">
                            {realtimeError}
                          </span>
                        )}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span
                          className="rounded-md border border-[var(--line)] px-2.5 py-1 text-xs font-medium text-[var(--text-muted)]"
                          aria-label={`Conversation status: ${formatConversationStatus(conversation.status)}`}
                        >
                          {formatConversationStatus(conversation.status)}
                        </span>

                        {(user.role === "ADMIN" ||
                          (user.role === "AGENT" &&
                            conversation.assignedAgentId === user.id)) && (
                          <>
                            {conversation.status === "OPEN" && (
                              <>
                                <button
                                  type="button"
                                  disabled={updatingStatus}
                                  onClick={() => void handleStatusChange("IN_PROGRESS")}
                                  className="rounded-lg bg-[var(--ink)] px-3 py-2 text-xs font-semibold text-[var(--surface)] transition-opacity hover:opacity-85 disabled:opacity-50"
                                >
                                  {updatingStatus ? "Updating..." : "Start working"}
                                </button>

                                <details className="relative">
                                  <summary className="cursor-pointer list-none rounded-lg border border-[var(--line)] px-3 py-2 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--paper)]">
                                    More
                                  </summary>
                                  <div className="absolute left-0 top-full z-20 mt-2 min-w-44 rounded-lg border border-[var(--line)] bg-[var(--surface)] p-1 shadow-lg">
                                    <button
                                      type="button"
                                      disabled={updatingStatus}
                                      onClick={() => void handleStatusChange("RESOLVED")}
                                      className="w-full rounded-md px-3 py-2 text-left text-sm text-[var(--text-muted)] hover:bg-[var(--paper)] disabled:opacity-50"
                                    >
                                      Resolve conversation
                                    </button>
                                  </div>
                                </details>
                              </>
                            )}

                            {conversation.status === "IN_PROGRESS" && (
                              <button
                                type="button"
                                disabled={updatingStatus}
                                onClick={() => void handleStatusChange("RESOLVED")}
                                className="rounded-lg bg-[var(--live)] px-3 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-85 disabled:opacity-50"
                              >
                                {updatingStatus ? "Updating..." : "Resolve conversation"}
                              </button>
                            )}

                            {conversation.status === "RESOLVED" && (
                              <>
                                <button
                                  type="button"
                                  disabled={updatingStatus}
                                  onClick={() => void handleStatusChange("OPEN")}
                                  className="rounded-lg bg-[var(--ink)] px-3 py-2 text-xs font-semibold text-[var(--surface)] transition-opacity hover:opacity-85 disabled:opacity-50"
                                >
                                  {updatingStatus ? "Updating..." : "Reopen"}
                                </button>

                                <details className="relative">
                                  <summary className="cursor-pointer list-none rounded-lg border border-[var(--line)] px-3 py-2 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--paper)]">
                                    More
                                  </summary>
                                  <div className="absolute left-0 top-full z-20 mt-2 min-w-44 rounded-lg border border-[var(--line)] bg-[var(--surface)] p-1 shadow-lg">
                                    <button
                                      type="button"
                                      disabled={updatingStatus}
                                      onClick={() => void handleStatusChange("IN_PROGRESS")}
                                      className="w-full rounded-md px-3 py-2 text-left text-sm text-[var(--text-muted)] hover:bg-[var(--paper)] disabled:opacity-50"
                                    >
                                      Reopen and work
                                    </button>
                                  </div>
                                </details>
                              </>
                            )}
                          </>
                        )}
                      </div>


                      {statusError && (
                        <p role="alert" className="mt-2 text-sm text-[var(--danger)]">
                          {statusError}
                        </p>
                      )}

                      {conversation.reopenRequestedAt &&
                        (user.role === "ADMIN" ||
                          (user.role === "AGENT" &&
                            conversation.assignedAgentId === user.id)) && (
                          <div className="mt-3 border-l-2 border-[var(--warning)] pl-3">
                            <p className="text-xs font-semibold text-[var(--warning)]">
                              Customer requested reopening
                            </p>

                            {conversation.reopenRequestMessage && (
                              <p className="mt-1 whitespace-pre-wrap text-sm text-[var(--text-muted)]">
                                {conversation.reopenRequestMessage}
                              </p>
                            )}

                            <p className="mt-1 text-xs text-[var(--text-subtle)]">
                              Submitted: {formatMessageTime(conversation.reopenRequestedAt)}
                            </p>
                          </div>
                        )}

                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--text-muted)]">
                        {(
                          user.role === "CUSTOMER"
                            ? [
                                {
                                  label: "Agent",
                                  online: conversation.assignedAgentId
                                    ? presenceByUserId[conversation.assignedAgentId]
                                    : undefined,
                                  waiting: !conversation.assignedAgentId,
                                },
                              ]
                            : user.role === "AGENT"
                              ? [
                                  {
                                    label: "Customer",
                                    online: presenceByUserId[conversation.customerId],
                                    waiting: false,
                                  },
                                ]
                              : [
                                  {
                                    label: "Customer",
                                    online: presenceByUserId[conversation.customerId],
                                    waiting: false,
                                  },
                                  ...(conversation.assignedAgentId
                                    ? [
                                        {
                                          label: "Agent",
                                          online: presenceByUserId[conversation.assignedAgentId],
                                          waiting: false,
                                        },
                                      ]
                                    : []),
                                ]
                        ).map((participant) => (
                          <span key={participant.label} className="inline-flex items-center gap-2">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                participant.waiting
                                  ? "bg-[var(--warning)]"
                                  : participant.online === true
                                    ? "bg-[var(--live)]"
                                    : participant.online === false
                                      ? "bg-[var(--text-subtle)]"
                                      : "bg-[var(--warning)]"
                              }`}
                              aria-hidden="true"
                            />
                            <span>
                              {participant.label}:{" "}
                              {participant.waiting
                                ? "Waiting for assignment"
                                : participant.online === true
                                  ? "Online"
                                  : participant.online === false
                                    ? "Offline"
                                    : "Checking"}
                            </span>
                          </span>
                        ))}
                      </div>

                    </header>


                    {user.role !== "CUSTOMER" && assistantExpanded && (
                      <section className="flex shrink-0 flex-col border-b border-line bg-paper lg:col-start-2 lg:row-start-1 lg:row-span-3 lg:min-h-0 lg:overflow-hidden lg:border-b-0 lg:border-l">
                        <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--surface)] px-4 py-4">
  <div className="flex min-w-0 items-center gap-3">
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--ai)]/10 text-lg text-[var(--ai)]">
      ✦
    </div>

    <div className="min-w-0">
      <p className="text-sm font-semibold text-[var(--ink)]">
        AI Copilot
      </p>
      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
        Intelligence for this conversation
      </p>
    </div>
  </div>

  <button
    type="button"
    onClick={() => setAssistantExpanded(false)}
    aria-label="Minimize AI assistant"
    title="Minimize AI assistant"
    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--surface)] text-sm text-[var(--ink)] transition-colors hover:border-[var(--ai)] hover:bg-[var(--ai)]/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai)]"
  >
    <span aria-hidden="true">→</span>
  </button>
</div>

                        {assistantExpanded && (
                          <div className="max-h-[42vh] min-h-0 space-y-6 overflow-y-auto bg-[var(--paper)] px-4 py-5 sm:px-5 lg:max-h-none lg:flex-1 lg:px-4 lg:py-5">
                            {/* Conversation summary */}
                            <section className="min-w-0 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-sm">
                              <div className="flex flex-col items-start gap-3">
                                <div>
                                  <h2 className="text-sm font-semibold text-[var(--ink)]">
                                    Conversation summary
                                  </h2>
                                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                                    Get a concise overview of the conversation so far.
                                  </p>
                                </div>

                                <button
                                  type="button"
                                  disabled={
                                    summaryLoading ||
                                    (conversation.status !== "OPEN" &&
                                      conversation.status !== "IN_PROGRESS")
                                  }
                                  onClick={() => void handleGenerateSummary()}
                                  className="w-full rounded-lg bg-[var(--ink)] px-4 py-2.5 text-xs font-semibold text-[var(--surface)] transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  {summaryLoading
                                    ? "Generating..."
                                    : summary
                                      ? "Regenerate summary"
                                      : "Generate summary"}
                                </button>
                              </div>

                              {summaryError && (
                                <p role="alert" className="mt-2 text-sm text-[var(--danger)]">
                                  {summaryError}
                                </p>
                              )}

                              {summary && (
                                <div
                                  role="region"
                                  aria-label="Generated conversation summary"
                                  tabIndex={0}
                                  className="mt-3 whitespace-pre-wrap rounded-lg border border-[var(--line)] bg-[var(--surface)] p-3 text-sm leading-relaxed text-[var(--ink)]"
                                >
                                  {summary}
                                </div>
                              )}

                              {(conversation.status === "RESOLVED" ||
                                conversation.status === "REJECTED") && (
                                <p className="mt-2 text-xs text-[var(--text-subtle)]">
                                  Summary generation is unavailable for closed conversations.
                                </p>
                              )}
                            </section>


                            {/* Knowledge search */}
                            <section className="min-w-0 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-sm">
                              <h2 className="text-sm font-semibold text-[var(--ink)]">
                                Relevant knowledge
                              </h2>
                              <p className="mt-1 text-xs text-[var(--text-muted)]">
                                Search internal documentation for information relevant to this case.
                              </p>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleSearchKnowledge(
                                    `${conversation.subject}\n${conversation.description}`,
                                  )
                                }
                                disabled={knowledgeLoading}
                                className="mt-4 w-full rounded-lg bg-[var(--ai)] px-4 py-3 text-xs font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                {knowledgeLoading
                                  ? "Finding relevant knowledge..."
                                  : "Find relevant knowledge for this conversation"}
                              </button>

                              <form
                                className="mt-3 flex min-w-0 flex-col gap-2"
                                onSubmit={(event) => {
                                  event.preventDefault();
                                  void handleSearchKnowledge();
                                }}
                              >
                                <label htmlFor="conversation-knowledge-query" className="sr-only">
                                  Search knowledge base
                                </label>
                                <input
                                  id="conversation-knowledge-query"
                                  value={knowledgeQuery}
                                  onChange={(event) =>
                                    setKnowledgeQuery(event.target.value)
                                  }
                                  maxLength={2000}
                                  placeholder="Search policies, procedures, and support articles..."
                                  className="w-full min-w-0 rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3 py-3 text-sm text-[var(--ink)] outline-none placeholder:text-[var(--text-subtle)] transition-colors focus:border-[var(--ai)] focus:ring-2 focus:ring-[var(--ai)]/15"
                                />
                                <button
                                  type="submit"
                                  disabled={
                                    knowledgeLoading || !knowledgeQuery.trim()
                                  }
                                  className="w-full rounded-lg border border-[var(--ai)] px-4 py-3 text-xs font-semibold text-[var(--ai)] transition-colors hover:bg-[var(--ai)]/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  {knowledgeLoading ? "Searching..." : "Search"}
                                </button>
                              </form>

                              {knowledgeError && (
                                <p role="alert" className="mt-2 text-sm text-[var(--danger)]">
                                  {knowledgeError}
                                </p>
                              )}

                              {knowledgeResults.length > 0 && (
                              <div
                                role="region"
                                aria-label={`Knowledge search results, ${knowledgeResults.length} found`}
                                tabIndex={0}
                                className="mt-3 space-y-2"
                              >
                                  {knowledgeResults.map((result) => (
                                    <article
                                      key={result.id}
                                      className="min-w-0 overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--paper)] p-3"
                                    >
                                      <p className="break-words text-xs font-semibold text-[var(--ink)]">
                                        {result.documentTitle}
                                      </p>
                                      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-muted)]">
                                        {result.content}
                                      </p>
                                    </article>
                                  ))}
                                </div>
                              )}

                              {!knowledgeLoading &&
                                !knowledgeError &&
                                knowledgeResults.length === 0 &&
                                knowledgeSearched && (
                                  <p className="mt-2 text-xs text-[var(--text-subtle)]">
                                    No matching knowledge chunks found.
                                  </p>
                                )}
                            </section>


                            {/* Ask knowledge */}
                            <section className="min-w-0 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-sm">
                              <h2 className="text-sm font-semibold text-[var(--ink)]">
                                Ask the knowledge base
                              </h2>
                              <p className="mt-1 text-xs text-[var(--text-muted)]">
                                Ask a question and review the answer alongside its source documents.
                              </p>

                              <form
                                onSubmit={handleAskKnowledge}
                                className="mt-3 flex flex-col gap-2"
                              >
                                <label htmlFor="conversation-knowledge-question" className="sr-only">
                                  Ask a knowledge question
                                </label>
                                <input
                                  id="conversation-knowledge-question"
                                  value={knowledgeQuestion}
                                  onChange={(event) =>
                                    setKnowledgeQuestion(event.target.value)
                                  }
                                  maxLength={2000}
                                  required
                                  placeholder="What does our policy say about this issue?"
                                  className="w-full min-w-0 rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3 py-3 text-sm text-[var(--ink)] outline-none placeholder:text-[var(--text-subtle)] transition-colors focus:border-[var(--ai)] focus:ring-2 focus:ring-[var(--ai)]/15"
                                />
                                <button
                                  type="submit"
                                  disabled={
                                    knowledgeAskLoading ||
                                    !knowledgeQuestion.trim()
                                  }
                                  className="w-full rounded-lg bg-[var(--ai)] px-4 py-3 text-xs font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  {knowledgeAskLoading ? "Asking..." : "Ask"}
                                </button>
                              </form>

                              {knowledgeAskError && (
                                <p role="alert" className="mt-2 text-sm text-[var(--danger)]">
                                  {knowledgeAskError}
                                </p>
                              )}

                              {knowledgeAnswer && (
                                <div
                                  role="region"
                                  aria-label="Knowledge base answer"
                                  tabIndex={0}
                                  className="mt-3 min-w-0 overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--paper)] p-3"
                                >
                                  <p className="break-words whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink)]">
                                    {knowledgeAnswer.answer}
                                  </p>

                                  {knowledgeAnswer.sources.length > 0 && (
                                    <div className="mt-4 border-t border-[var(--line)] pt-3">
                                      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
                                        Sources
                                      </p>
                                      <ul className="mt-2 space-y-1">
                                        {knowledgeAnswer.sources.map((source) => (
                                          <li
                                            key={source.chunkId}
                                            className="text-xs text-[var(--text-muted)]"
                                          >
                                            {source.documentTitle}
                                          </li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}
                                </div>
                              )}
                            </section>

                            <div className="rounded-lg border border-[var(--ai)]/20 bg-[var(--ai)]/5 p-3">
                              <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                                AI-generated content is an aid for staff review. Verify information before using it in a customer reply.
                              </p>
                            </div>
                          </div>
                        )}
                      </section>
                    )}

                    <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
                      {aiAnnouncement}
                    </div>


                    <div
                      ref={messagesContainerRef}
                      onScroll={handleMessagesScroll}
                      className="relative min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-6 lg:col-start-1 lg:row-start-2"
                      role="log"
                      aria-label="Conversation messages"
                      aria-relevant="additions"
                    >
                      {conversation.messages.length === 0 && (
                        <div className="flex min-h-full flex-col items-center justify-center px-6 py-10 text-center">
                          {user.role === "AGENT" &&
                          conversation.assignedAgentId === user.id &&
                          conversation.status === "IN_PROGRESS" ? (
                            <>
                              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--ai)]/10">
                                <span className="flex items-center gap-1" aria-hidden="true">
                                  <span className="h-5 w-1 rounded-full bg-[var(--ai)]" />
                                  <span className="mt-2 h-5 w-1 rounded-full bg-[var(--ai)]" />
                                </span>
                              </div>

                              <h2 className="text-base font-semibold text-[var(--ink)]">
                                Start the conversation
                              </h2>

                              <p className="mt-2 max-w-sm text-sm text-[var(--text-muted)]">
                                Generate an AI-assisted first reply based on the conversation details,
                                then review and edit it before sending.
                              </p>

                              <button
                                type="button"
                                disabled={aiLoading}
                                onClick={() => void handleGenerateFirstReply()}
                                className="mt-5 rounded-lg bg-[var(--ai)] px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {aiLoading ? "Generating reply..." : "Generate first reply"}
                              </button>
                            </>
                          ) : (
                            <p className="text-sm text-[var(--text-muted)]">
                              No messages yet.
                            </p>
                          )}
                        </div>
                      )}


                      {conversation.messages.map((message, index) => {
                        const isOwnMessage = message.senderId === user.id;
                        const isLatestCustomerMessage =
                          index === conversation.messages.length - 1 &&
                          message.sender.role === "CUSTOMER";

                        const canSuggestReplies =
                          user.role === "AGENT" &&
                          conversation.assignedAgentId === user.id &&
                          conversation.status === "IN_PROGRESS";

                        return (
                          <div
                            key={message.id}
                            className={`flex flex-col ${
                              isOwnMessage ? "items-end" : "items-start"
                            }`}
                          >
                            <article
                              className={`max-w-[85%] rounded-xl px-4 py-3 sm:max-w-[75%] ${
                                isOwnMessage
                                  ? "rounded-br-sm bg-ink text-surface"
                                  : "rounded-bl-sm border border-line bg-paper text-ink"
                              }`}
                            >
                              <p className="mb-1 text-xs font-semibold opacity-80">
                                {isOwnMessage ? "You" : message.sender.name}
                              </p>

                              <p className="whitespace-pre-wrap wrap-break-word text-sm">
                                {message.content}
                              </p>

                              <p className="mt-2 text-right text-xs opacity-70">
                                {formatMessageTime(message.createdAt)}
                              </p>
                            </article>

                            {isLatestCustomerMessage && canSuggestReplies && (
                              <div  className="mt-2 w-full max-w-[85%]">
                                <button
                                  type="button"
                                  disabled={aiLoading}
                                  aria-expanded={showReplySuggestions}
                                  onClick={() => {
                                    if (replySuggestions) {
                                      setShowReplySuggestions((current) => !current);
                                    } else {
                                      setShowReplySuggestions(true);
                                      void handleGenerateReplySuggestions();
                                    }
                                  }}
                                  className="inline-flex items-center gap-2 rounded-full border border-[var(--ai)]/30 px-3 py-1.5 text-xs font-semibold text-[var(--ai)] transition-colors hover:bg-[var(--ai)]/5  disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  <span className="flex items-center gap-0.5" aria-hidden="true">
                                    <span className="h-3 w-0.5 rounded-full bg-[var(--ai)]" />
                                    <span className="mt-1 h-3 w-0.5 rounded-full bg-[var(--ai)]" />
                                  </span>
                                  {aiLoading
                                    ? "Generating suggestions..."
                                    : showReplySuggestions
                                      ? "Hide suggestions"
                                      : "Suggest replies"}
                                </button>




                              </div>
                            )}
                          </div>
                        );
                      })}


                      {hasNewMessages && (
                        <div className="sticky bottom-2 z-10 flex justify-center">
                            <button
                            type="button"
                            onClick={() => {
                                const container = messagesContainerRef.current;
                                if (!container) return;

                                container.scrollTo({
                                top: container.scrollHeight,
                                behavior: "smooth",
                                });

                                isNearBottomRef.current = true;
                                setHasNewMessages(false);
                            }}
                            className="rounded-full border border-[var(--ai)]/30 bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--ai)] shadow-md transition-colors hover:bg-[var(--ai)]/5"
                            >
                            ↓ New messages
                            </button>
                        </div>
                        )}
                    </div>


                    {conversation.status === "RESOLVED" &&
                    user.role === "CUSTOMER" ? (

                      <div className="shrink-0 border-t border-[var(--line)] bg-[var(--surface)] p-4 sm:px-5 sm:py-4 lg:col-start-1 lg:row-start-3">
                        {conversation.reopenRequestedAt ? (
                          <div className="border-l-2 border-[var(--warning)] pl-3">
                            <p className="text-sm font-semibold text-[var(--warning)]">
                              Reopening request pending
                            </p>
                            <p className="mt-1 text-sm text-[var(--text-muted)]">
                              Your request has been submitted. An agent will review it.
                            </p>

                            {conversation.reopenRequestMessage && (
                              <p className="mt-2 whitespace-pre-wrap text-sm text-[var(--ink)]">
                                {conversation.reopenRequestMessage}
                              </p>
                            )}

                            <p className="mt-2 text-xs text-[var(--text-subtle)]">
                              Submitted: {formatMessageTime(conversation.reopenRequestedAt)}
                            </p>
                          </div>
                        ) : (
                          <form onSubmit={handleRequestReopen}>
                            <div className="mb-3">
                              <h3 className="text-sm font-semibold text-[var(--ink)]">
                                Need more help?
                              </h3>
                              <p className="mt-1 text-sm text-[var(--text-muted)]">
                                Explain why you need this conversation reopened.
                              </p>
                            </div>

                            <label
                              htmlFor="reopen-message"
                              className="sr-only"
                            >
                              Why do you need this conversation reopened?
                            </label>

                            <textarea
                              id="reopen-message"
                              required
                              maxLength={1000}
                              rows={3}
                              value={reopenMessage}
                              onChange={(event) => setReopenMessage(event.target.value)}
                              placeholder="Explain why you need further assistance..."
                              className="w-full resize-y rounded-lg border border-[var(--line)] bg-[var(--paper)] px-4 py-3 text-sm text-[var(--ink)] outline-none transition-colors placeholder:text-[var(--text-subtle)] focus:border-[var(--ai)]"
                            />

                            {reopenError && (
                              <p role="alert" className="mt-2 text-sm text-[var(--danger)]">
                                {reopenError}
                              </p>
                            )}

                            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                              <p className="text-xs tabular-nums text-[var(--text-subtle)]">
                                {reopenMessage.length}/1000 characters
                              </p>

                              <button
                                type="submit"
                                disabled={requestingReopen || !reopenMessage.trim()}
                                className="rounded-lg bg-[var(--ink)] px-4 py-2.5 text-sm font-semibold text-[var(--surface)] transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                {requestingReopen ? "Submitting..." : "Request reopening"}
                              </button>
                            </div>
                          </form>
                        )}
                      </div>

                    ) : conversation.status === "RESOLVED" ? (
                      <div className="shrink-0 border-t border-[var(--line)] bg-[var(--surface)] px-5 py-4 lg:col-start-1 lg:row-start-3">
                        <p className="text-center text-sm text-[var(--text-muted)]">
                          This conversation has been resolved. No new messages can be sent.
                        </p>
                      </div>
                    ) : conversation.status === "REJECTED" ? (
                      <div className="shrink-0 border-t border-[var(--line)] bg-[var(--surface)] px-5 py-4 lg:col-start-1 lg:row-start-3">
                        <div className="border-l-2 border-[var(--danger)] pl-3">
                          <p className="text-sm font-semibold text-[var(--danger)]">
                            This conversation was rejected.
                          </p>

                          {conversation.rejectionReason && (
                            <p className="mt-1 whitespace-pre-wrap text-sm text-[var(--text-muted)]">
                              {conversation.rejectionReason}
                            </p>
                          )}

                          <p className="mt-1 text-sm text-[var(--text-muted)]">
                            Messaging is unavailable for rejected conversations.
                          </p>
                        </div>
                      </div>
                    ) : canSendMessage ? (

                      <form
                        onSubmit={handleSendMessage}
                        className="shrink-0 border-t border-[var(--line)] bg-[var(--surface)] p-3 sm:px-5 sm:py-4 lg:col-start-1 lg:row-start-3"
                      >
                        {showReplySuggestions && replySuggestions && (
                          <div id="ai-reply-suggestions" className="mb-3 flex items-stretch gap-2 overflow-x-auto pb-1">
                            {(
                              [
                                ["direct", "Direct"],
                                ["clarifying", "Clarifying"],
                                ["empathetic", "Empathetic"],
                              ] as const
                            ).map(([key, label]) => (
                              <button
                                key={key}
                                type="button"
                                title={replySuggestions[key]}
                                onClick={() => {
                                  setContent(replySuggestions[key]);
                                  setSelectedSuggestion(key);
                                }}
                                className={`min-w-40 flex-1 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai)] focus-visible:ring-offset-2 ${
                                  selectedSuggestion === key
                                    ? "border-[var(--ai)] bg-[var(--ai)]/10"
                                    : "border-line bg-[var(--surface)] hover:border-[var(--ai)]/50 hover:bg-[var(--ai)]/5"
                                }`}
                              >
                                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--ai)]">
                                  {label}
                                </span>
                                <span className="mt-1 block line-clamp-2 text-xs leading-relaxed text-[var(--text-muted)]">
                                  {replySuggestions[key]}
                                </span>
                              </button>
                            ))}

                            <button
                              type="button"
                              aria-label="Dismiss AI suggestions"
                              onClick={() => setShowReplySuggestions(false)}
                              className="shrink-0 self-start rounded-md px-2 py-2 text-xs text-[var(--text-subtle)] hover:bg-[var(--paper)]"
                            >
                              ✕
                            </button>
                          </div>
                        )}

                        {aiError && (
                          <p role="alert" className="mb-2 text-sm text-[var(--danger)]">
                            {aiError}
                          </p>
                        )}

                        <label htmlFor="message-content" className="sr-only">
                          Your message
                        </label>

                        <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] transition-colors focus-within:border-[var(--ai)]">
                          <textarea
                            id="message-content"
                            name="content"
                            required
                            maxLength={5000}
                            rows={2}
                            value={content}
                            onChange={(event) => setContent(event.target.value)}
                            placeholder="Write a reply..."
                            className="max-h-36 min-h-16 w-full resize-y bg-transparent px-4 py-3 text-sm text-[var(--ink)] outline-none placeholder:text-[var(--text-subtle)]"
                          />

                          <div className="flex items-center justify-between gap-3 px-3 pb-3">
                            <span className="text-xs tabular-nums text-[var(--text-subtle)]">
                              {content.length}/5000
                            </span>

                            <button
                              type="submit"
                              disabled={sending || !content.trim()}
                              className="rounded-lg bg-[var(--ink)] px-4 py-2 text-sm font-semibold text-[var(--surface)] transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              {sending ? "Sending..." : "Send"}
                            </button>
                          </div>
                        </div>

                        {sendError && (
                          <p role="alert" className="mt-2 text-sm text-[var(--danger)]">
                            {sendError}
                          </p>
                        )}
                      </form>

                    ) : (
                      <div className="shrink-0 border-t border-[var(--line)] bg-[var(--surface)] px-5 py-4 lg:col-start-1 lg:row-start-3">
                        {conversation.status === "OPEN" && user.role === "CUSTOMER" ? (
                          <div>
                            <p className="text-sm font-semibold text-[var(--ink)]">
                              Your conversation is in the queue.
                            </p>
                            <p className="mt-1 text-sm text-[var(--text-muted)]">
                              You can reply once an agent picks it up.
                            </p>
                          </div>
                        ) : conversation.status === "OPEN" && user.role === "AGENT" ? (
                          <p className="text-sm text-text-muted">
                            Claim this conversation before sending a reply.
                          </p>
                        ) : user.role === "ADMIN" ? (
                          <p className="text-sm text-text-muted">
                            Admin view is read-only. Admins cannot send messages.
                          </p>
                        ) : (
                          <p className="text-sm text-text-muted">
                            Messaging is unavailable for this conversation.
                          </p>
                        )}
                      </div>
                    )}

                  </section>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
