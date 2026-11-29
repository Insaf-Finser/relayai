"use client";

import Link from "next/link";
import { MotionConfig } from "framer-motion";
import { ProgressProvider } from "../progress";
import AdminStage from "./AdminStage";
import AgentStage from "./AgentStage";
import Contact from "./Contact";
import CustomerStage from "./CustomerStage";
import Intro from "./Intro";
import JourneyPath from "./JourneyPath";
import KnowledgeStage from "./KnowledgeStage";
import NorthstarPreview from "./NorthstarPreview";

/*
  /demo: a self-contained product showcase. All state is local to this page.
  It makes no API calls, uses no authentication and touches no real data.
*/

export default function DemoShowcase() {
  return (
    <MotionConfig reducedMotion="user">
      <ProgressProvider>
        <div className="min-h-dvh bg-paper text-ink">
          <header className="fixed inset-x-0 top-0 z-40 border-b border-line bg-paper/95 backdrop-blur">
            <nav
              aria-label="Showcase"
              className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-5 sm:px-8 lg:px-12"
            >
              <Link
                href="/"
                aria-label="RelayAI home"
                className="flex min-h-11 items-center gap-2.5"
              >
                <span
                  aria-hidden="true"
                  className="flex size-8 items-center justify-center rounded-md bg-ink font-display text-lg font-semibold text-accent"
                >
                  R
                </span>
                <span className="font-display text-lg font-semibold tracking-tight">
                  RelayAI
                </span>
              </Link>
              <div className="flex items-center gap-5 text-sm font-medium text-text-muted">
                <a href="#example" className="interactive hidden min-h-11 items-center hover:text-ink sm:inline-flex">
                  Example
                </a>
                <a href="#journey" className="interactive hidden min-h-11 items-center hover:text-ink sm:inline-flex">
                  Journey
                </a>
                <a href="#contact" className="interactive inline-flex min-h-11 items-center hover:text-ink">
                  Contact
                </a>
              </div>
            </nav>
          </header>

          <main>
            <Intro />
            <NorthstarPreview />

            <div id="journey" className="scroll-mt-16">
              <div className="mx-auto max-w-[1280px] px-5 pb-8 pt-20 sm:px-8 lg:px-12 lg:pt-28">
                <p className="font-mono text-xs text-text-subtle">The journey</p>
                <h2 className="font-display mt-3 max-w-3xl text-4xl font-semibold leading-[1.05] sm:text-5xl">
                  Four stages, one request
                </h2>
                <p className="mt-4 max-w-2xl text-base leading-7 text-text-muted">
                  Work through the stages in order. Each one asks you to do the
                  real steps in a sample interface, and finishing it unlocks the
                  next. Completed stages stay open if you want to revisit them.
                </p>
              </div>

              <JourneyPath />

              <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-12">
                <CustomerStage />
                <AgentStage />
                <AdminStage />
                <KnowledgeStage />
              </div>
            </div>

            <Contact />
          </main>
        </div>
      </ProgressProvider>
    </MotionConfig>
  );
}
