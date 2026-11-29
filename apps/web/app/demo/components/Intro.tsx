"use client";

import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { prefersReducedMotion, scrollToId } from "../progress";
import { ActionButton, SampleBadge } from "./ui";

/*
  Section 1: Meet RelayAI. Every capability listed here exists in the current
  product (checked against the repository), nothing more.
*/

const CAPABILITIES = [
  {
    who: "Customers",
    text: "Send a request and follow the conversation and its status.",
  },
  {
    who: "Agents",
    text: "Claim requests from a shared queue, with AI summaries and suggested replies to review.",
  },
  {
    who: "Admins",
    text: "See every conversation, assign agents and change a conversation\u2019s status.",
  },
  {
    who: "Knowledge Base",
    text: "Upload support documents, search them by meaning and ask questions answered with sources.",
  },
];

export default function Intro() {
  const rootRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      gsap.from("[data-intro]", {
        opacity: 0,
        y: 16,
        duration: 0.6,
        ease: "power3.out",
        stagger: 0.08,
        clearProps: "opacity,transform",
      });
    }, root);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={rootRef}
      id="top"
      aria-labelledby="demo-title"
      className="mx-auto max-w-[1280px] px-5 pb-16 pt-32 sm:px-8 lg:px-12 lg:pb-24 lg:pt-40"
    >
      <div className="grid gap-14 lg:grid-cols-12 lg:items-start lg:gap-x-12">
        <div className="lg:col-span-7">
          <p data-intro className="font-mono text-xs text-text-subtle">
            Product showcase
          </p>
          <h1
            id="demo-title"
            data-intro
            className="font-display mt-4 max-w-3xl text-[clamp(2.6rem,6vw,5.4rem)] font-semibold leading-[0.97] tracking-[-0.06em]"
          >
            Meet RelayAI, the connected support workspace
          </h1>
          <p
            data-intro
            className="mt-6 max-w-xl text-lg leading-8 text-text-muted"
          >
            RelayAI brings customer conversations, agent workflows, AI
            assistance and a knowledge base into one workspace. Follow one
            example request through all four.
          </p>
          <p
            data-intro
            className="mt-4 max-w-xl border-l-2 border-accent pl-4 text-sm leading-6 text-text-muted"
          >
            Support slows down when conversations, customer details and
            documentation live in different places.
          </p>
          <div data-intro className="mt-8 flex flex-wrap items-center gap-4">
            <ActionButton onClick={() => scrollToId("example")}>
              Explore RelayAI <span aria-hidden="true">→</span>
            </ActionButton>
            <a
              href="#contact"
              className="interactive inline-flex min-h-11 items-center text-sm font-semibold underline decoration-line underline-offset-4 hover:decoration-ink"
            >
              Contact
            </a>
          </div>
        </div>

        <div data-intro className="lg:col-span-5">
          <div className="rounded-[var(--radius-panel)] border border-line bg-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold">What it does today</p>
              <SampleBadge>Verified against the app</SampleBadge>
            </div>
            <ul className="mt-4 divide-y divide-line">
              {CAPABILITIES.map((item) => (
                <li key={item.who} className="py-3">
                  <p className="text-sm font-semibold">{item.who}</p>
                  <p className="mt-0.5 text-sm leading-6 text-text-muted">
                    {item.text}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
