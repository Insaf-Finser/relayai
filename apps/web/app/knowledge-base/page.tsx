"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
  PENDING: "bg-amber-50 text-amber-700",
  PROCESSING: "bg-blue-50 text-blue-700",
  COMPLETED: "bg-green-50 text-green-700",
  FAILED: "bg-red-50 text-red-700",
} as const;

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
  // Semantic search
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<
    KnowledgeSearchResult[]
    >([]);
    const [searching, setSearching] = useState(false);

    // AI question and answer
    const [question, setQuestion] = useState("");
    const [answerResult, setAnswerResult] =
    useState<KnowledgeAnswerResult | null>(null);
    const [asking, setAsking] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadDocuments = useCallback(async (showLoading = true) => {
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
  }, [token]);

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

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!token || !searchQuery.trim()) {
        setError("Please enter a search query.");
        return;
    }

    setSearching(true);
    setError(null);
    setSearchResults([]);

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

  if (!token || !user || (user.role !== "AGENT" && user.role !== "ADMIN")) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50">
        <p className="text-sm text-gray-600">Checking your session...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-blue-600">RelayAI</p>
            <h1 className="mt-1 text-3xl font-bold text-gray-900">
              Knowledge Base
            </h1>
            <p className="mt-2 text-sm text-gray-600">
              Manage documents used by the AI support assistant.
            </p>
          </div>

          <Link
            href="/dashboard"
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Back to dashboard
          </Link>
        </header>

        <section className="mt-8 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold text-gray-900">
            Upload a document
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Add PDF or TXT documents. Maximum file size: 5 MB.
          </p>

          <form onSubmit={handleUpload} className="mt-5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,application/pdf,text/plain"
              onChange={(event) =>
                handleFileChange(event.target.files?.[0] ?? null)
              }
              className="block w-full text-sm text-gray-700 file:mr-4 file:rounded-lg file:border-0 file:bg-blue-50 file:px-4 file:py-2.5 file:text-sm file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
            />

            {selectedFile && (
              <p className="mt-3 text-sm text-gray-600">
                Selected: {selectedFile.name} (
                {formatFileSize(selectedFile.size)})
              </p>
            )}

            <button
              type="submit"
              disabled={!selectedFile || uploading}
              className="mt-4 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {uploading ? "Uploading and processing..." : "Upload document"}
            </button>
          </form>
        </section>

        <section className="mt-8 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-lg font-semibold text-gray-900">
                Search knowledge base
            </h2>

            <p className="mt-1 text-sm text-gray-600">
                Find relevant information across your uploaded documents using semantic search.
            </p>

            <form onSubmit={handleSearch} className="mt-5 flex flex-col gap-3 sm:flex-row">
                <input
                type="text"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Ask a question or enter search terms..."
                className="min-w-0 flex-1 rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />

                <button
                type="submit"
                disabled={!searchQuery.trim() || searching}
                className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                {searching ? "Searching..." : "Search"}
                </button>
            </form>

            {searchResults.length > 0 && (
                <div className="mt-6 space-y-4">
                <h3 className="font-semibold text-gray-900">
                    Retrieved results ({searchResults.length})
                </h3>

                {searchResults.map((result) => (
                    <article
                    key={result.id}
                    className="rounded-xl border border-gray-200 p-4"
                    >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-semibold text-gray-900">
                        {result.documentTitle}
                        </h4>

                        <span className="text-xs text-gray-500">
                        Chunk {result.chunkIndex + 1}
                        </span>
                    </div>

                    <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-gray-700">
                        {result.content}
                    </p>

                    <p className="mt-3 text-xs text-gray-500">
                        Source: {result.originalName}
                    </p>
                    </article>
                ))}
                </div>
            )}

            {!searching &&
                searchResults.length === 0 &&
                searchQuery.trim() !== "" && (
                <p className="mt-5 text-sm text-gray-500">
                    No results found. Try a different query.
                </p>
                )}
        </section>

        <section className="mt-8 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-lg font-semibold text-gray-900">
                Ask the AI assistant
            </h2>

            <p className="mt-1 text-sm text-gray-600">
                Ask questions about your uploaded documents. Answers are generated using retrieved knowledge base content.
            </p>

            <form onSubmit={handleAsk} className="mt-5 space-y-3">
                <textarea
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="Ask something about your company knowledge base..."
                rows={3}
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />

                <button
                type="submit"
                disabled={!question.trim() || asking}
                className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                {asking ? "Generating answer..." : "Ask AI"}
                </button>
            </form>

            {answerResult && (
                <div className="mt-6 rounded-xl border border-blue-100 bg-blue-50/50 p-5">
                <h3 className="font-semibold text-gray-900">
                    Answer
                </h3>

                <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-gray-700">
                    {answerResult.answer}
                </p>

                <div className="mt-5 border-t border-blue-100 pt-4">
                    <h4 className="text-sm font-semibold text-gray-900">
                    Sources ({answerResult.sources.length})
                    </h4>

                    {answerResult.sources.length === 0 ? (
                    <p className="mt-2 text-sm text-gray-500">
                        No source references were returned.
                    </p>
                    ) : (
                    <ul className="mt-3 space-y-2">
                        {answerResult.sources.map((source) => (
                        <li
                            key={source.chunkId}
                            className="rounded-lg border border-gray-200 bg-white p-3"
                        >
                            <p className="text-sm font-medium text-gray-800">
                            {source.documentTitle}
                            </p>

                            <p className="mt-1 text-xs text-gray-500">
                            Chunk ID: {source.chunkId}
                            </p>
                        </li>
                        ))}
                    </ul>
                    )}
                </div>
                </div>
            )}
        </section>

        {error && (
          <p
            role="alert"
            className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        {success && (
          <p
            role="status"
            className="mt-5 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700"
          >
            {success}
          </p>
        )}

        <section className="mt-8 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Uploaded documents
              </h2>
              <p className="mt-1 text-sm text-gray-600">
                {documents.length}{" "}
                {documents.length === 1 ? "document" : "documents"} in the
                knowledge base
              </p>
            </div>

            <button
              type="button"
              onClick={() => void loadDocuments()}
              disabled={loading}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              {loading ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          {loading ? (
            <p className="mt-6 text-sm text-gray-500">
              Loading documents...
            </p>
          ) : documents.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-gray-300 p-8 text-center">
              <p className="font-medium text-gray-700">
                No documents uploaded yet
              </p>
              <p className="mt-1 text-sm text-gray-500">
                Upload a PDF or TXT document to get started.
              </p>
            </div>
          ) : (
            <div className="mt-5 divide-y divide-gray-100">
              {documents.map((document) => (
                <article
                  key={document.id}
                  className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <h3 className="wrap-break-word font-semibold text-gray-900">
                      {document.originalName}
                    </h3>
                    <p className="mt-1 text-sm text-gray-500">
                      {document.mimeType} · {formatFileSize(document.sizeBytes)}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      Uploaded by {document.uploadedBy.name} ·{" "}
                      {formatDate(document.createdAt)}
                    </p>

                    <div className="mt-2">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                          PROCESSING_STATUS_STYLES[document.processingStatus]
                        }`}
                      >
                        {PROCESSING_STATUS_LABELS[document.processingStatus]}
                      </span>
                    </div>

                    {document.processingStatus === "FAILED" &&
                      document.processingError && (
                        <p className="mt-2 text-sm text-red-600">
                          Processing failed: {document.processingError}
                        </p>
                      )}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleDelete(document)}
                    disabled={deletingId !== null}
                    className="self-start rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 sm:self-center"
                  >
                    {deletingId === document.id ? "Deleting..." : "Delete"}
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
