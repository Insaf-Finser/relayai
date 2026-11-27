
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import WorkspaceShell from "../components/workspace-shell";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth-context";

type KnowledgeDocument = {
  id: string;
  title: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  processingStatus: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  processingError: string | null;
  uploadedBy: {
    id: string;
    name: string;
    email: string;
  };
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

type KnowledgeAnswerSource = {
  documentId: string;
  documentTitle: string;
  chunkId: string;
  distance: number;
};

type KnowledgeAnswerResult = {
  question: string;
  answer: string;
  sources: KnowledgeAnswerSource[];
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

const PROCESSING_STATUS_LABELS = {
  PENDING: "Queued",
  PROCESSING: "Processing",
  COMPLETED: "Ready",
  FAILED: "Failed",
} as const;

const PROCESSING_STATUS_STYLES = {
  PENDING: "border-amber-400/20 bg-amber-400/10 text-amber-300",
  PROCESSING: "border-sky-400/20 bg-sky-400/10 text-sky-300",
  COMPLETED: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
  FAILED: "border-rose-400/20 bg-rose-400/10 text-rose-300",
} as const;

function FileMark({ mimeType }: { mimeType: string }) {
  const isPdf = mimeType.toLowerCase().includes("pdf");

  return (
    <span
      className={`flex size-11 shrink-0 items-center justify-center rounded-xl border font-mono text-xs font-bold ${
        isPdf
          ? "border-rose-400/20 bg-rose-400/10 text-rose-300"
          : "border-sky-400/20 bg-sky-400/10 text-sky-300"
      }`}
      aria-label={isPdf ? "PDF file" : "Text file"}
    >
      {isPdf ? "PDF" : "TXT"}
    </span>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
  trailing,
}: {
  eyebrow: string;
  title: string;
  description: string;
  trailing?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
          {eyebrow}
        </p>
        <h2 className="mt-2 font-display text-xl font-semibold tracking-tight text-ink sm:text-2xl">
          {title}
        </h2>
        <p className="mt-1.5 max-w-2xl text-sm leading-6 text-text-muted">
          {description}
        </p>
      </div>
      {trailing}
    </div>
  );
}

export default function KnowledgeBasePage() {
  const router = useRouter();
  const { token, user, isAuthLoading } = useAuth();

  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<KnowledgeSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const [question, setQuestion] = useState("");
  const [answerResult, setAnswerResult] = useState<KnowledgeAnswerResult | null>(
    null,
  );
  const [asking, setAsking] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadDocuments = useCallback(
    async (showLoading = true) => {
      if (!token) return;

      if (showLoading) setLoading(true);
      setError(null);

      try {
        const result = await api<KnowledgeDocument[]>("/knowledge-base", {
          token,
        });

        setDocuments(result);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load knowledge documents.",
        );
      } finally {
        if (showLoading) setLoading(false);
      }
    },
    [token],
  );

  useEffect(() => {
    const hasActiveDocuments = documents.some(
      (document) =>
        document.processingStatus === "PENDING" ||
        document.processingStatus === "PROCESSING",
    );

    if (!token || !hasActiveDocuments) return;

    const interval = window.setInterval(() => {
      void loadDocuments(false);
    }, 3000);

    return () => window.clearInterval(interval);
  }, [documents, token, loadDocuments]);

  useEffect(() => {
    if (isAuthLoading) return;

    if (!token || !user) {
      router.replace("/login");
      return;
    }

    if (user.role !== "AGENT" && user.role !== "ADMIN") {
      router.replace("/dashboard");
      return;
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadDocuments();
  }, [isAuthLoading, token, user, router, loadDocuments]);

  function handleFileChange(file: File | null) {
    setError(null);
    setSuccess(null);

    if (!file) {
      setSelectedFile(null);
      return;
    }

    const extension = file.name.split(".").pop()?.toLowerCase();

    if (extension !== "pdf" && extension !== "txt") {
      setSelectedFile(null);
      setError("Only PDF and TXT files are supported.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setSelectedFile(null);
      setError("The file must be 5 MB or smaller.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setSelectedFile(file);
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!token || !selectedFile) {
      setError("Please select a PDF or TXT file first.");
      return;
    }

    const formData = new FormData();
    formData.append("file", selectedFile);

    setUploading(true);
    setError(null);
    setSuccess(null);

    try {
      await api<unknown>("/knowledge-base/upload", {
        method: "POST",
        token,
        body: formData,
      });

      setSelectedFile(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      await loadDocuments();
      setSuccess("Document uploaded and queued for processing.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to upload the document.",
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!token || !searchQuery.trim()) {
      setError("Please enter a search query.");
      return;
    }

    setSearching(true);
    setError(null);
    setSuccess(null);
    setSearchResults([]);
    setHasSearched(false);

    try {
      const results = await api<KnowledgeSearchResult[]>(
        "/knowledge-base/search",
        {
          method: "POST",
          token,
          body: {
            query: searchQuery.trim(),
          },
        },
      );

      setSearchResults(results);
      setHasSearched(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to search the knowledge base.",
      );
    } finally {
      setSearching(false);
    }
  }

  async function handleAsk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!token || !question.trim()) {
      setError("Please enter a question.");
      return;
    }

    setAsking(true);
    setError(null);
    setSuccess(null);
    setAnswerResult(null);

    try {
      const result = await api<KnowledgeAnswerResult>(
        "/knowledge-base/ask",
        {
          method: "POST",
          token,
          body: {
            question: question.trim(),
          },
        },
      );

      setAnswerResult(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to generate an answer.",
      );
    } finally {
      setAsking(false);
    }
  }

  async function handleDelete(document: KnowledgeDocument) {
    if (!token) return;

    const confirmed = window.confirm(
      `Delete "${document.originalName}" from the knowledge base?`,
    );

    if (!confirmed) return;

    setDeletingId(document.id);
    setError(null);
    setSuccess(null);

    try {
      await api<{ message: string; id: string }>(
        `/knowledge-base/${document.id}`,
        {
          method: "DELETE",
          token,
        },
      );

      await loadDocuments();
      setSuccess(`"${document.originalName}" was deleted.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete the document.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  if (isAuthLoading || !token || !user) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-paper text-text-muted">
        <div className="flex items-center gap-3 text-sm">
          <span className="size-2 animate-pulse rounded-full bg-accent" />
          Checking your workspace...
        </div>
      </main>
    );
  }

  if (user.role !== "AGENT" && user.role !== "ADMIN") {
    return null;
  }

  const readyCount = documents.filter(
    (document) => document.processingStatus === "COMPLETED",
  ).length;

  const activeCount = documents.filter(
    (document) =>
      document.processingStatus === "PENDING" ||
      document.processingStatus === "PROCESSING",
  ).length;

  return (
    <WorkspaceShell
      title="Knowledge base"
      description="Your team's reference library. Organise documents and retrieve grounded answers from the information your support team trusts."
    >
      <div className="space-y-8">
        <section className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-line bg-surface p-4 sm:p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-text-subtle">
              Library
            </p>
            <div className="mt-3 flex items-end justify-between gap-3">
              <p className="font-display text-3xl font-semibold tabular-nums text-ink">
                {documents.length}
              </p>
              <span className="text-xs text-text-muted">Documents</span>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-surface p-4 sm:p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-text-subtle">
              Indexed
            </p>
            <div className="mt-3 flex items-end justify-between gap-3">
              <p className="font-display text-3xl font-semibold tabular-nums text-emerald-300">
                {readyCount}
              </p>
              <span className="text-xs text-text-muted">Ready to retrieve</span>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-surface p-4 sm:p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-text-subtle">
              In progress
            </p>
            <div className="mt-3 flex items-end justify-between gap-3">
              <p className="font-display text-3xl font-semibold tabular-nums text-sky-300">
                {activeCount}
              </p>
              <span className="text-xs text-text-muted">Being processed</span>
            </div>
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200"
          >
            <span className="mt-0.5 font-bold">!</span>
            <p>{error}</p>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200"
          >
            <span className="mt-0.5 font-bold">✓</span>
            <p>{success}</p>
          </div>
        )}

        <section className="overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="border-b border-line p-5 sm:p-7">
            <SectionHeading
              eyebrow="01 / Add to your library"
              title="Bring knowledge into Relay"
              description="Upload internal guides, policies, troubleshooting notes, and other support material. Documents are processed before they become available for retrieval."
            />
          </div>

          <form onSubmit={handleUpload} className="p-5 sm:p-7">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,application/pdf,text/plain"
              onChange={(event) =>
                handleFileChange(event.target.files?.[0] ?? null)
              }
              className="sr-only"
              id="knowledge-file"
            />

            <label
              htmlFor="knowledge-file"
              className="group flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-line bg-paper/60 px-5 py-9 text-center transition-colors duration-200 hover:border-accent/60 hover:bg-paper sm:py-12"
            >
              <span className="flex size-12 items-center justify-center rounded-2xl border border-line bg-surface text-accent transition-transform duration-200 group-hover:-translate-y-1">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  className="size-5"
                  aria-hidden="true"
                >
                  <path
                    d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 15.5v3A1.5 1.5 0 006.5 20h11a1.5 1.5 0 001.5-1.5v-3"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>

              <span className="mt-4 text-sm font-semibold text-ink">
                {selectedFile ? "Choose a different document" : "Select a document to upload"}
              </span>
              <span className="mt-1 text-xs text-text-muted">
                PDF or TXT · Maximum file size 5 MB
              </span>
            </label>

            {selectedFile && (
              <div className="mt-4 flex flex-col gap-3 rounded-xl border border-accent/20 bg-accent/5 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <FileMark mimeType={selectedFile.type} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">
                      {selectedFile.name}
                    </p>
                    <p className="mt-0.5 text-xs text-text-muted">
                      {formatFileSize(selectedFile.size)} · Ready to upload
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className="self-start text-xs font-medium text-text-muted transition-colors hover:text-ink sm:self-center"
                >
                  Remove
                </button>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-text-subtle">
                Supported formats are checked before upload.
              </p>
              <button
                type="submit"
                disabled={!selectedFile || uploading}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-ink px-5 py-3 text-sm font-semibold text-paper transition-all duration-200 hover:bg-ink/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-40"
              >
                {uploading && (
                  <span className="size-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current" />
                )}
                {uploading ? "Uploading document..." : "Add to knowledge base"}
                {!uploading && <span aria-hidden="true">↗</span>}
              </button>
            </div>
          </form>
        </section>

        <section className="overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="border-b border-line p-5 sm:p-7">
            <SectionHeading
              eyebrow="02 / Retrieve information"
              title="Search your knowledge"
              description="Find relevant passages across processed documents using semantic search. Search results show the source document and the retrieved passage."
            />
          </div>

          <div className="p-5 sm:p-7">
            <form onSubmit={handleSearch}>
              <label
                htmlFor="knowledge-search"
                className="mb-2 block text-xs font-medium text-text-muted"
              >
                Search query
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative min-w-0 flex-1">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-text-subtle"
                    aria-hidden="true"
                  >
                    <circle
                      cx="10.8"
                      cy="10.8"
                      r="6.8"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    />
                    <path
                      d="m16 16 4 4"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                  <input
                    id="knowledge-search"
                    type="text"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="e.g. How do we handle a refund request?"
                    className="w-full rounded-lg border border-line bg-paper py-3 pl-11 pr-4 text-sm text-ink outline-none transition-colors placeholder:text-text-subtle focus:border-accent/60 focus:ring-2 focus:ring-accent/10"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!searchQuery.trim() || searching}
                  className="rounded-lg border border-line bg-paper px-5 py-3 text-sm font-semibold text-ink transition-colors hover:border-accent/50 hover:bg-accent/5 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {searching ? "Searching..." : "Search library"}
                </button>
              </div>
            </form>

            {searching && (
              <div className="mt-6 flex items-center gap-3 text-sm text-text-muted">
                <span className="size-4 animate-spin rounded-full border-2 border-accent/20 border-t-accent" />
                Retrieving relevant passages...
              </div>
            )}

            {hasSearched && !searching && (
              <div className="mt-7">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-ink">
                    Retrieved passages
                  </p>
                  <span className="rounded-full border border-line bg-paper px-2.5 py-1 text-xs tabular-nums text-text-muted">
                    {searchResults.length} results
                  </span>
                </div>

                {searchResults.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-line px-5 py-8 text-center">
                    <p className="text-sm font-medium text-ink">
                      No matching passages found
                    </p>
                    <p className="mt-1 text-xs text-text-muted">
                      Try a broader query or check whether your documents have finished processing.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {searchResults.map((result, index) => (
                      <article
                        key={result.id}
                        className="rounded-xl border border-line bg-paper/60 p-4 sm:p-5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface font-mono text-xs text-text-muted">
                              {String(index + 1).padStart(2, "0")}
                            </span>
                            <div className="min-w-0">
                              <h3 className="truncate text-sm font-semibold text-ink">
                                {result.documentTitle}
                              </h3>
                              <p className="mt-0.5 truncate text-xs text-text-muted">
                                {result.originalName}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 rounded-md border border-line bg-surface px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-text-muted">
                            Chunk {result.chunkIndex + 1}
                          </span>
                        </div>

                        <p className="mt-4 whitespace-pre-wrap border-l-2 border-accent/40 pl-4 text-sm leading-7 text-text-muted">
                          {result.content}
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="border-b border-line p-5 sm:p-7">
            <SectionHeading
              eyebrow="03 / Ask with context"
              title="Ask your knowledge base"
              description="Ask a question in natural language. The assistant generates an answer from retrieved knowledge and returns the source references used."
            />
          </div>

          <div className="p-5 sm:p-7">
            <form onSubmit={handleAsk} className="space-y-3">
              <label
                htmlFor="knowledge-question"
                className="block text-xs font-medium text-text-muted"
              >
                Your question
              </label>
              <textarea
                id="knowledge-question"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="What should an agent know before handling a customer escalation?"
                rows={3}
                className="w-full resize-y rounded-lg border border-line bg-paper px-4 py-3 text-sm leading-6 text-ink outline-none transition-colors placeholder:text-text-subtle focus:border-accent/60 focus:ring-2 focus:ring-accent/10"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-text-subtle">
                  Answers are grounded in retrieved document content.
                </p>
                <button
                  type="submit"
                  disabled={!question.trim() || asking}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-5 py-3 text-sm font-semibold text-ink transition-all duration-200 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {asking && (
                    <span className="size-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current" />
                  )}
                  {asking ? "Generating answer..." : "Generate answer"}
                  {!asking && <span aria-hidden="true">↗</span>}
                </button>
              </div>
            </form>

            {answerResult && (
              <div className="mt-7 overflow-hidden rounded-xl border border-accent/20 bg-paper/70">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
                  <div className="flex items-center gap-2">
                    <span className="size-2 rounded-full bg-accent" />
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink">
                      Generated response
                    </p>
                  </div>
                  <span className="text-[10px] font-medium uppercase tracking-wider text-text-subtle">
                    {answerResult.sources.length} source
                    {answerResult.sources.length === 1 ? "" : "s"}
                  </span>
                </div>

                <div className="p-4 sm:p-6">
                  <p className="whitespace-pre-wrap text-sm leading-7 text-ink">
                    {answerResult.answer}
                  </p>

                  <div className="mt-7 border-t border-line pt-5">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">
                        Referenced documents
                      </h3>
                      <span className="text-xs tabular-nums text-text-subtle">
                        {answerResult.sources.length} references
                      </span>
                    </div>

                    {answerResult.sources.length === 0 ? (
                      <p className="mt-3 text-sm text-text-muted">
                        No source references were returned.
                      </p>
                    ) : (
                      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                        {answerResult.sources.map((source, index) => (
                          <li
                            key={source.chunkId}
                            className="flex min-w-0 items-start gap-3 rounded-lg border border-line bg-surface p-3"
                          >
                            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-accent/10 font-mono text-[10px] text-accent">
                              {String(index + 1).padStart(2, "0")}
                            </span>
                            <div className="min-w-0">
                              <p className="break-words text-sm font-medium text-ink">
                                {source.documentTitle}
                              </p>
                              <p className="mt-1 break-all font-mono text-[10px] text-text-subtle">
                                {source.chunkId}
                              </p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="border-b border-line p-5 sm:p-7">
            <SectionHeading
              eyebrow="04 / Library management"
              title="Your documents"
              description="Track processing status and manage the source material available to your support team."
              trailing={
                <button
                  type="button"
                  onClick={() => void loadDocuments()}
                  disabled={loading}
                  className="inline-flex items-center gap-2 rounded-lg border border-line bg-paper px-3.5 py-2.5 text-xs font-semibold text-text-muted transition-colors hover:border-accent/50 hover:text-ink disabled:opacity-40"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    className={`size-3.5 ${loading ? "animate-spin" : ""}`}
                    aria-hidden="true"
                  >
                    <path
                      d="M20 7v5h-5M4 17v-5h5"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M5.5 9a7 7 0 0112-2L20 12M4 12l2.5 5a7 7 0 0012-2"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  {loading ? "Refreshing" : "Refresh"}
                </button>
              }
            />
          </div>

          <div className="px-5 sm:px-7">
            {loading ? (
              <div className="flex items-center gap-3 py-10 text-sm text-text-muted">
                <span className="size-4 animate-spin rounded-full border-2 border-accent/20 border-t-accent" />
                Loading your documents...
              </div>
            ) : documents.length === 0 ? (
              <div className="py-14 text-center">
                <span className="mx-auto flex size-12 items-center justify-center rounded-2xl border border-line bg-paper text-text-subtle">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    className="size-5"
                    aria-hidden="true"
                  >
                    <path
                      d="M7 3.75h6.5L19 9.25v10A1.75 1.75 0 0117.25 21h-10A1.75 1.75 0 015.5 19.25V5.5A1.75 1.75 0 017.25 3.75Z"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M13 4v5.5h5.5M8.5 14h7M8.5 17h7"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                <p className="mt-4 text-sm font-semibold text-ink">
                  Your library is empty
                </p>
                <p className="mt-1 text-xs text-text-muted">
                  Upload your first PDF or TXT document to get started.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-line">
                {documents.map((document) => (
                  <article
                    key={document.id}
                    className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3.5">
                      <FileMark mimeType={document.mimeType} />

                      <div className="min-w-0 flex-1">
                        <h3 className="break-words text-sm font-semibold text-ink">
                          {document.originalName}
                        </h3>
                        <p className="mt-1 text-xs text-text-muted">
                          {formatFileSize(document.sizeBytes)}{" "}
                          <span className="mx-1 text-text-subtle">/</span>
                          {document.mimeType}
                        </p>
                        <p className="mt-1.5 text-xs text-text-subtle">
                          Added by {document.uploadedBy.name} ·{" "}
                          {formatDate(document.createdAt)}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${
                              PROCESSING_STATUS_STYLES[document.processingStatus]
                            }`}
                          >
                            <span
                              className={`size-1.5 rounded-full ${
                                document.processingStatus === "COMPLETED"
                                  ? "bg-emerald-300"
                                  : document.processingStatus === "FAILED"
                                    ? "bg-rose-300"
                                    : document.processingStatus === "PROCESSING"
                                      ? "animate-pulse bg-sky-300"
                                      : "bg-amber-300"
                              }`}
                            />
                            {PROCESSING_STATUS_LABELS[document.processingStatus]}
                          </span>

                          {document.processingStatus === "FAILED" &&
                            document.processingError && (
                              <p className="text-xs text-rose-300">
                                {document.processingError}
                              </p>
                            )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleDelete(document)}
                      disabled={deletingId !== null}
                      className="self-start rounded-lg border border-rose-400/20 px-3 py-2 text-xs font-semibold text-rose-300 transition-colors hover:border-rose-400/40 hover:bg-rose-400/10 disabled:cursor-not-allowed disabled:opacity-40 sm:self-center"
                    >
                      {deletingId === document.id ? "Deleting..." : "Delete"}
                    </button>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-line bg-paper/50 px-5 py-3 sm:px-7">
            <p className="text-[10px] leading-5 text-text-subtle">
              Processing status updates automatically while documents are queued or processing.
            </p>
          </div>
        </section>
      </div>
    </WorkspaceShell>
  );
}
