"use client";

import { CONTACT } from "../demo-data";

export default function Contact() {
  return (
    <section
      id="contact"
      aria-labelledby="contact-title"
      className="mx-auto max-w-[1280px] scroll-mt-20 px-5 py-20 sm:px-8 lg:px-12 lg:py-28"
    >
      <div className="rounded-2xl bg-accent px-7 py-14 sm:px-14 sm:py-20">
        <h2
          id="contact-title"
          className="font-display max-w-2xl text-4xl font-semibold leading-[1.05] sm:text-6xl"
        >
          Interested in bringing RelayAI to your company?
        </h2>
        <p className="mt-5 max-w-lg text-base leading-7 text-ink/75 sm:text-lg">
          Let&rsquo;s talk about how RelayAI could fit your team&rsquo;s
          customer-support workflow.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <a
            href={CONTACT.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            className="interactive inline-flex min-h-12 items-center gap-3 rounded-[var(--radius-control)] bg-ink px-5 text-sm font-semibold text-surface hover:-translate-y-0.5"
          >
            Contact me on LinkedIn <span aria-hidden="true">↗</span>
          </a>
          {CONTACT.email && (
            <a
              href={`mailto:${CONTACT.email}`}
              className="interactive inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
            >
              {CONTACT.email}
            </a>
          )}
          <a
            href={CONTACT.github}
            target="_blank"
            rel="noopener noreferrer"
            className="interactive inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
          >
            View the project on GitHub ↗
          </a>
        </div>
      </div>
    </section>
  );
}
