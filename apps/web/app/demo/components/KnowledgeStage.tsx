"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { KB_ANSWER, KB_DOCS } from "../demo-data";
import { useProgress } from "../progress";
import StageShell from "./StageShell";
import { ActionButton, AppWindow, Thinking } from "./ui";

/*
  Knowledge Base stage. The real page (agents and admins only) uploads PDF or
  TXT files up to 5 MB, processes them in the background (Pending, Processing,
  Ready or Failed), searches them by meaning and answers questions with
  sources. Here the documents, the matches and the answer are scripted
  Northstar samples, and the answer is built only from the passages shown.
*/

type Processing = "idle" | "PENDING" | "PROCESSING" | "COMPLETED";

const PROCESSING_LABEL: Record<Exclude<Processing, "idle">, string> = {
  PENDING: "Pending",
  PROCESSING: "Processing",
  COMPLETED: "Ready",
};

const PHASES = [
  "Extracting the text",
  "Splitting it into passages",
  "Creating embeddings",
];

const EXISTING = KB_DOCS.filter((doc) => doc.id !== "delivery");
const UPLOADED = KB_DOCS.find((doc) => doc.id === "delivery")!;

export default function KnowledgeStage() {
  const { completeStage } = useProgress();
  const [processing, setProcessing] = useState<Processing>("idle");
  const [query, setQuery] = useState("order has not arrived");
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [question, setQuestion] = useState(
    "What do we do when an order is more than 10 days late?",
  );
  const [asking, setAsking] = useState(false);
  const [asked, setAsked] = useState(false);
  const timers = useRef<number[]>([]);

  const ready = processing === "COMPLETED";
  const allDone = ready && searched && asked;

  useEffect(() => {
    if (allDone) completeStage("knowledge");
  }, [allDone, completeStage]);

  useEffect(() => {
    const pending = timers;
    return () => {
      pending.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  function later(callback: () => void, ms: number) {
    timers.current.push(window.setTimeout(callback, ms));
  }

  function upload() {
    setProcessing("PENDING");
    later(() => setProcessing("PROCESSING"), 700);
    later(() => setProcessing("COMPLETED"), 2600);
  }

  function search(event: FormEvent) {
    event.preventDefault();
    if (!ready || !query.trim()) return;
    setSearching(true);
    later(() => {
      setSearching(false);
      setSearched(true);
    }, 800);
  }

  function ask(event: FormEvent) {
    event.preventDefault();
    if (!ready || !question.trim()) return;
    setAsking(true);
    later(() => {
      setAsking(false);
      setAsked(true);
    }, 1000);
  }

  function replay() {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    setProcessing("idle");
    setSearching(false);
    setSearched(false);
    setAsking(false);
    setAsked(false);
    setQuery("order has not arrived");
    setQuestion("What do we do when an order is more than 10 days late?");
  }

  const phaseIndex =
    processing === "PROCESSING" ? 1 : processing === "COMPLETED" ? PHASES.length : 0;

  return (
    <StageShell
      stageId="knowledge"
      onReplay={replay}
      steps={[
        { id: "upload", label: "Upload a document and watch it become ready", done: ready },
        { id: "search", label: "Search the documents by meaning", done: searched },
        { id: "ask", label: "Ask a question and read the sources", done: asked },
      ]}
    >
      <AppWindow title="Knowledge base" role="Agents and admins only">
        <div className="space-y-8 p-5 sm:p-6">
          {/* Documents and upload */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-semibold">Documents</h3>
                <p className="mt-1 text-sm text-text-muted">
                  PDF or TXT files up to 5 MB.
                </p>
              </div>
              <ActionButton onClick={upload} disabled={processing !== "idle"}>
                Upload sample document
              </ActionButton>
            </div>

            <ul className="mt-4 divide-y divide-line rounded-[var(--radius-control)] border border-line">
              <AnimatePresence initial={false}>
                {processing !== "idle" && (
                  <motion.li
                    key="uploaded"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    transition={{ duration: 0.3 }}
                    className="overflow-hidden"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{UPLOADED.file}</p>
                        <p className="text-xs text-text-muted">{UPLOADED.title}</p>
                      </div>
                      <span
                        role="status"
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                          ready
                            ? "border-live/30 bg-live/10 text-live"
                            : "border-ai/30 bg-ai/10 text-ai"
                        }`}
                      >
                        {PROCESSING_LABEL[processing]}
                      </span>
                    </div>
                    <ol className="flex flex-wrap gap-x-5 gap-y-1 px-3.5 pb-3 text-xs">
                      {PHASES.map((phase, index) => (
                        <li
                          key={phase}
                          className={index < phaseIndex ? "text-ink" : "text-text-subtle"}
                        >
                          {index < phaseIndex ? "✓ " : "· "}
                          {phase}
                        </li>
                      ))}
                    </ol>
                  </motion.li>
                )}
              </AnimatePresence>
              {EXISTING.map((doc) => (
                <li key={doc.id} className="flex flex-wrap items-center justify-between gap-2 p-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{doc.file}</p>
                    <p className="text-xs text-text-muted">{doc.title}</p>
                  </div>
                  <span className="rounded-full border border-live/30 bg-live/10 px-2 py-0.5 text-[11px] font-medium text-live">
                    Ready
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Search */}
          <div>
            <h3 className="font-display text-xl font-semibold">Search</h3>
            <form onSubmit={search} className="mt-3 flex flex-wrap gap-2">
              <label htmlFor="kb-search" className="sr-only">
                Search the knowledge base
              </label>
              <input
                id="kb-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                disabled={!ready}
                className="min-h-11 min-w-0 flex-1 rounded-[var(--radius-control)] border border-line bg-surface px-3 text-sm disabled:bg-paper"
              />
              <ActionButton type="submit" disabled={!ready || searching}>
                Search
              </ActionButton>
            </form>
            {!ready && (
              <p className="mt-2 text-xs text-text-muted">
                Upload the document first. Search only covers documents that are Ready.
              </p>
            )}
            {searching && <div className="mt-3"><Thinking label="Searching the documents…" /></div>}
            {searched && !searching && (
              <ul className="mt-4 space-y-2" aria-label="Search results">
                {KB_DOCS.map((doc, index) => (
                  <motion.li
                    key={doc.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.08 }}
                    className={`rounded-[var(--radius-control)] border p-3 ${
                      index === 0 ? "border-ink bg-surface" : "border-line bg-paper/60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-semibold">{doc.title}</p>
                      <span className="text-[11px] text-text-muted">{doc.match}</span>
                    </div>
                    <div
                      aria-hidden="true"
                      className="mt-2 h-1 overflow-hidden rounded-full bg-line"
                    >
                      <motion.div
                        className="h-full rounded-full bg-ink"
                        initial={{ width: 0 }}
                        animate={{ width: `${doc.strength}%` }}
                        transition={{ duration: 0.6, delay: 0.15 + index * 0.08 }}
                      />
                    </div>
                    <p className="mt-2 text-xs leading-5 text-text-muted">{doc.passage}</p>
                  </motion.li>
                ))}
              </ul>
            )}
          </div>

          {/* Ask */}
          <div>
            <h3 className="font-display text-xl font-semibold">Ask</h3>
            <form onSubmit={ask} className="mt-3 flex flex-wrap gap-2">
              <label htmlFor="kb-ask" className="sr-only">
                Ask a question
              </label>
              <input
                id="kb-ask"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                disabled={!ready}
                className="min-h-11 min-w-0 flex-1 rounded-[var(--radius-control)] border border-line bg-surface px-3 text-sm disabled:bg-paper"
              />
              <ActionButton type="submit" variant="ai" disabled={!ready || asking}>
                Ask
              </ActionButton>
            </form>
            {asking && <div className="mt-3"><Thinking label="Reading the matching passages…" /></div>}
            {asked && !asking && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="mt-4 rounded-[var(--radius-control)] border border-ai/30 bg-ai/5 p-4"
              >
                <p className="text-[11px] font-semibold text-ai">
                  Illustrative answer, built only from the passages above
                </p>
                <p className="mt-1 text-sm leading-6">{KB_ANSWER}</p>
                <p className="mt-3 text-xs font-semibold text-text-subtle">Sources</p>
                <ul className="mt-1 space-y-0.5 text-xs text-text-muted">
                  <li>{KB_DOCS[0].title}</li>
                  <li>{KB_DOCS[1].title}</li>
                  <li>{KB_DOCS[2].title}</li>
                </ul>
                <p className="mt-3 text-xs text-text-muted">
                  Agents read this, then write or edit their own reply. Knowledge
                  is never sent to customers, and it never resolves a
                  conversation.
                </p>
              </motion.div>
            )}
          </div>
        </div>
      </AppWindow>
    </StageShell>
  );
}
