
import Link from "next/link";
import PreviewMotion from "./components/PreviewMotion";
import CapabilitiesExperience from "./components/CapabilitiesExperience";
import WorkflowExperience from "./components/WorkflowExperience";

const features = [
  {
    number: "01",
    title: "One place for every conversation.",
    description:
      "Keep every customer request in view, with its conversation, status and ownership easy to follow.",
    tag: "CONVERSATIONS",
  },
  {
    number: "02",
    title: "Know who's handling what.",
    description:
      "Agents can claim requests, take ownership and see what is waiting in the shared queue.",
    tag: "TEAM WORKFLOW",
  },
  {
    number: "03",
    title: "Understand before you reply.",
    description:
      "Get a quick conversation summary and an AI-suggested reply that agents can review before sending.",
    tag: "AI COPILOT",
  },
  {
    number: "04",
    title: "Keep support knowledge together.",
    description:
      "Add support documents to a shared knowledge base, keeping useful guidance organised for your team.",
    tag: "KNOWLEDGE BASE",
  },
];

function RelayMark() {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className="size-9"
    >
      <path
        d="M8 12H20V24H40M8 36H20V24"
        stroke="currentColor"
        strokeWidth="2"
      />
      <circle cx="8" cy="12" r="3" fill="currentColor" />
      <circle cx="8" cy="36" r="3" fill="currentColor" />
      <circle cx="40" cy="24" r="4" fill="#C6F24E" />
      <circle cx="20" cy="24" r="3" fill="currentColor" />
    </svg>
  );
}

export default function Home() {
  return (
    <main className="overflow-x-clip bg-paper text-ink">
      {/* Navigation */}
      <header className="relative z-10 border-b border-line">
        <nav
          aria-label="Main navigation"
          className="mx-auto flex h-[76px] max-w-[1440px] items-center justify-between px-5 sm:px-8 lg:px-12"
        >
          <Link href="/" className="flex items-center gap-2.5">
            <RelayMark />
            <span className="font-display text-xl font-semibold tracking-tight">
              RelayAI
            </span>
          </Link>

          <div className="hidden items-center gap-8 text-sm text-text-muted md:flex">
            <a href="#about" className="interactive hover:text-ink">
              About
            </a>
            <a href="#capabilities" className="interactive hover:text-ink">
              Capabilities
            </a>
            <a href="#workflow" className="interactive hover:text-ink">
              How it works
            </a>
          </div>

          <div className="flex items-center gap-4">
            <Link
              href="/login"
              className="hidden text-sm font-medium text-text-muted transition-colors hover:text-ink sm:inline"
            >
              Sign in
            </Link>
            <Link
              href="/demo"
              className="rounded-md bg-ink px-4 py-2.5 text-sm font-semibold text-surface transition-transform hover:-translate-y-0.5"
            >
              Try the demo <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </nav>
      </header>

      {/* Hero */}
      <section className="relative mx-auto flex max-w-[1640px] flex-col items-center gap-10 px-5 pb-16 pt-4 sm:gap-12 sm:px-8 sm:pb-20 sm:pt-6 lg:gap-12 lg:px-12 lg:pb-24 lg:pt-8">
        <div className="relative z-10 flex w-full max-w-4xl flex-col items-center text-center mt-9">
          <div className="mb-4 flex items-center justify-center gap-3">
            <span className="h-px w-8 bg-ai" />
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-text-muted">
              A connected support workspace
            </span>
          </div>

          <h1 className="max-w-4xl font-display text-[clamp(3.1rem,7vw,7.3rem)] font-semibold leading-[0.94] tracking-[-0.075em]">
            Support works
            <br />
            better when
            <br />
            <span className="relative inline-block">
              it connects.
              <span className="absolute -bottom-1 left-0 h-2 w-[72%] bg-accent sm:h-3" />
            </span>
          </h1>

          <p className="mt-7  max-w-4xl text-base leading-8 text-text-muted sm:text-lg">
            RelayAI brings customer conversations, team workflows, AI
            assistance and support knowledge into one connected workspace.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-6">
            <Link
              href="/demo"
              className="group inline-flex items-center gap-5 rounded-md bg-ink px-5 py-3.5 text-sm font-semibold text-surface transition-transform hover:-translate-y-1"
            >
              Explore RelayAI
              <span className="transition-transform group-hover:translate-x-1">
                →
              </span>
            </Link>
            <a
              href="#about"
              className="text-sm font-semibold text-ink underline decoration-line underline-offset-4 transition-colors hover:decoration-ai"
            >
              Discover the platform
            </a>
          </div>


        </div>


        {/* Product workspace preview */}
        <PreviewMotion>
          <div className="relative z-20 isolate mx-auto -mt-5 w-full max-w-[1580px] before:pointer-events-none before:absolute before:-inset-x-[5%] before:top-[8%] before:-z-10 before:h-[75%] before:rounded-[50%] before:bg-[radial-gradient(ellipse_at_center,rgba(91,74,224,0.19),transparent_68%)] before:blur-3xl before:content-['']">


            <div className="relay-preview-scroll-tilt relative overflow-hidden rounded-xl border border-[#D0CEC7] bg-surface">
              {/* Application header */}
              <div className="flex h-14 items-center justify-between border-b border-line bg-surface px-5">
                <div className="flex items-center gap-2">
                  <span className="flex size-7 text-xs items-center justify-center rounded-md bg-ink  font-bold text-white">
                    R
                  </span>
                  <span className="text-sm font-semibold">RelayAI</span>
                  <span className="text-text-subtle">/</span>
                  <span className="text-xs text-text-muted">Inbox</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-live" />
                  <span className="text-xs text-text-muted">Connected</span>
                  <span className="ml-2 flex size-7 text-xs items-center justify-center rounded-full bg-paper  font-semibold">
                    S
                  </span>
                </div>
              </div>

              <div className="grid min-h-[540px] grid-cols-[minmax(0,0.9fr)_minmax(0,2.4fr)] sm:grid-cols-[260px_minmax(0,1fr)]">
                {/* Conversation list */}
                <aside className="border-r border-line bg-paper/70">
                  <div className="border-b border-line p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold">Conversations</p>
                      <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-text-muted">
                        08
                      </span>
                    </div>
                    <div className="mt-3 rounded-md border border-line bg-surface px-2 py-1.5 text-xs text-text-subtle">
                      Search conversations...
                    </div>
                  </div>

                  <div className="p-2">
                    <p className="px-2 py-2 text-[10px] font-semibold uppercase tracking-[0.13em] text-text-subtle">
                      Assigned to you
                    </p>

                    {[
                      {
                        initials: "MC",
                        name: "Maya Chen",
                        message: "I still can't access...",
                        time: "2m",
                        active: true,
                      },
                      {
                        initials: "JD",
                        name: "Jordan Davis",
                        message: "Thanks for your help!",
                        time: "18m",
                        active: false,
                      },
                      {
                        initials: "AL",
                        name: "Alex Lee",
                        message: "About my recent order...",
                        time: "1h",
                        active: false,
                      },
                      {
                        initials: "SK",
                        name: "Sam Kim",
                        message: "Could you check this?",
                        time: "3h",
                        active: false,
                      },
                    ].map((conversation) => (
                      <div
                        key={conversation.name}
                        className={`mb-1 rounded-md p-2.5 ${
                          conversation.active
                            ? "border border-ai/20 bg-ai/5"
                            : "border border-transparent"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`flex size-8 text-[10px] shrink-0 items-center justify-center rounded-full  font-semibold ${
                              conversation.active
                                ? "bg-ai text-white"
                                : "bg-line text-ink"
                            }`}
                          >
                            {conversation.initials}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <p className="truncate text-xs font-semibold">
                                {conversation.name}
                              </p>
                              <span className="text-[10px] text-text-subtle">
                                {conversation.time}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-[10px] text-text-muted">
                              {conversation.message}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </aside>

                {/* Active conversation */}
                <div className="flex min-w-0 flex-col">
                  <div className="flex items-center justify-between border-b border-line px-5 py-4">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        Maya Chen
                      </p>
                      <p className="mt-0.5 text-[11px] text-text-subtle">
                        Customer · Account access
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full border border-live/30 bg-live/10 px-2 py-1 text-[10px] font-medium text-live">
                      Open
                    </span>
                  </div>

                  <div className="flex-1 space-y-5 p-5">
                    <div className="text-center">
                      <span className="rounded-full bg-paper px-2 py-1 text-[11px] text-text-subtle">
                        Today · 10:42 AM
                      </span>
                    </div>

                    <div className="flex items-start gap-2">
                      <span className="flex size-7 text-[10px] shrink-0 items-center justify-center rounded-full bg-ai/10  font-semibold text-ai">
                        MC
                      </span>
                      <div className="max-w-[88%]">
                        <p className="mb-1 text-[10px] text-text-subtle">
                          Maya · 10:42 AM
                        </p>
                        <div className="rounded-lg rounded-tl-sm border border-line bg-paper px-4 py-3 text-xs leading-6 sm:text-sm text-ink ">
                          Hi! I&apos;m having trouble accessing my account after
                          resetting my password. Could you help?
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <div className="max-w-[88%]">
                        <p className="mb-1 text-right text-[10px] text-text-subtle">
                          You · 10:45 AM
                        </p>
                        <div className="rounded-lg rounded-tr-sm bg-ink px-4 py-3 text-xs leading-6 sm:text-sm text-white ">
                          Of course, Maya. Let&apos;s work through this together.
                          Are you seeing an error message?
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2">
                      <span className="flex size-7 text-[10px] shrink-0 items-center justify-center rounded-full bg-ai/10  font-semibold text-ai">
                        MC
                      </span>
                      <div className="max-w-[88%]">
                        <p className="mb-1 text-[10px] text-text-subtle">
                          Maya · 10:47 AM
                        </p>
                        <div className="rounded-lg rounded-tl-sm border border-line bg-paper px-4 py-3 text-xs leading-6 sm:text-sm text-ink ">
                          It says my session has expired whenever I sign in.
                        </div>
                      </div>
                    </div>

                    {/* AI assistance preview */}
                    <div className="rounded-lg border border-ai/35 bg-[#F0EDFF] p-5 shadow-[0_8px_24px_rgba(91,74,224,0.10)]">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="flex size-6 items-center justify-center rounded bg-ai text-[10px] font-bold text-white">
                            AI
                          </span>
                          <span className="text-xs font-semibold text-ink">
                            Reply suggestion
                          </span>
                        </div>
                        <span className="rounded-full bg-ai/10 px-2 py-1 text-[10px] font-semibold text-ai">AI Copilot</span>
                      </div>
                      <p className="mt-3 text-sm leading-6 text-ink">
                        Acknowledge the session issue and guide Maya through
                        clearing the existing session before trying again.
                      </p>
                      <div className="mt-3 flex items-center justify-between border-t border-ai/15 pt-2">
                        <span className="text-[10px] text-text-subtle">
                          Review before sending
                        </span>
                        <span className="text-[9px] font-semibold text-ai">
                          Suggested reply ↗
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Composer */}
                  <div className="border-t border-line p-4 sm:p-5">
                    <div className="rounded-md border border-line bg-surface px-3 py-2.5">
                      <p className="text-xs text-text-subtle">
                        Write a reply...
                      </p>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-[10px] text-text-subtle">
                          Reply to Maya
                        </span>
                        <span className="rounded bg-ink px-2.5 py-1.5 text-[10px] font-semibold text-white">
                          Send reply ↗
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Floating product annotation */}
            <div className="absolute -bottom-5 -right-3 hidden items-center gap-3 rounded-lg border border-[#D9D8D2] bg-surface px-5 py-3.5 shadow-[0_12px_32px_rgba(20,24,31,0.12)] sm:flex">
              <span className="flex size-7 items-center justify-center rounded-md bg-accent text-xs font-bold text-ink">
                ↗
              </span>
              <div>
                <p className="text-xs font-semibold">One connected workflow</p>
                <p className="mt-0.5 text-[10px] text-text-subtle">
                  Conversations + AI assistance
                </p>
              </div>
            </div>
          </div>
        </PreviewMotion>

        <div className="flex items-center justify-center gap-4 border-t border-line pt-5">
          <span className="flex size-2.5 rounded-full bg-live" />
          <p className="text-xs tracking-wide text-text-subtle">
            ONE WORKSPACE. CONNECTED SUPPORT.
          </p>
        </div>

      </section>

      {/* Introduction */}
      <section
        id="about"
        className="border-y border-line bg-surface"
      >
        <div className="mx-auto grid max-w-[1440px] gap-12 px-5 py-20 sm:gap-14 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24 lg:px-12 lg:py-32"
        >
          <div>

            <h2 className="mt-6 max-w-md font-display text-5xl font-semibold leading-[1.05] tracking-[-0.055em] sm:text-6xl lg:text-7xl">
              Support starts
            <span className="block text-text-muted">with context.</span>
            </h2>
          </div>

          <div className="lg:pt-10">
            <p className="max-w-3xl text-xl leading-normal tracking-[-0.035em] text-ink sm:text-3xl sm:leading-[1.4]">
              Customer support gets harder when conversations, customer details and useful information are scattered. Without the full context, even simple issues take longer to resolve.
            </p>
            <p className="mt-6 max-w-2xl border-l-2 border-accent pl-5 text-sm leading-7 text-text-muted sm:mt-8 sm:text-base sm:leading-8">
              RelayAI brings conversations, customer context and team knowledge into one place, so your team can spend less time searching and more time helping.
            </p>
          </div>
        </div>
      </section>

      {/* Capabilities */}
<CapabilitiesExperience />

      {/* Workflow */}
      <WorkflowExperience />


      {/* CTA */}
      <section className="mx-auto max-w-[1440px] px-5 py-24 sm:px-8 sm:py-32 lg:px-12 lg:py-40">
        <div className="relative min-h-[440px] overflow-hidden rounded-2xl bg-accent px-7 py-14 sm:px-14 sm:py-20 lg:min-h-[520px] lg:px-20 lg:py-24">
          {/* Background geometry */}
          <div className="pointer-events-none absolute -right-32 -top-40 size-[560px] rounded-full border border-ink/15" />
          <div className="pointer-events-none absolute -right-12 -top-20 size-[400px] rounded-full border border-ink/15" />
          <div className="pointer-events-none absolute right-12 top-12 size-[240px] rounded-full border border-ink/15" />

          <div className="relative flex min-h-[340px] flex-col justify-between gap-16 lg:min-h-[400px]">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink/60">
                TAKE A CLOSER LOOK · RELAYAI
              </p>

              <h2 className="mt-8 max-w-4xl font-display text-5xl font-semibold leading-[1.02] tracking-[-0.055em] sm:text-7xl lg:text-[88px]">
                See what connected support looks like.
              </h2>

              <p className="mt-7 max-w-xl text-base leading-8 text-ink/70 sm:text-lg">
                Step inside RelayAI and explore how customer conversations,
                AI assistance and team knowledge work together.
              </p>
            </div>

            <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:justify-between">
              <Link
                href="/demo"
                className="group inline-flex items-center gap-8 rounded-md bg-ink px-7 py-4 text-sm font-semibold text-surface transition-transform hover:-translate-y-1"
              >
                Try the demo
                <span className="transition-transform group-hover:translate-x-1">
                  →
                </span>
              </Link>

              <a
                href="https://www.linkedin.com/in/insaf-finser/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-semibold text-ink underline decoration-ink/30 underline-offset-4 transition-colors hover:decoration-ink"
              >
                Have questions or interested? Contact me ↗
              </a>
            </div>
          </div>
        </div>
      </section>



      {/* Footer */}
      <footer className="overflow-hidden bg-[#20242D] text-white md:h-[50svh] md:max-h-[50svh]">
        <div className="mx-auto flex h-full max-w-[1440px] flex-col justify-between px-5 py-7 sm:px-8 sm:py-8 lg:px-12 lg:py-9">

          {/* Top identity */}
          <div className="flex items-center justify-between">
            <Link href="/" className="font-display text-xl font-semibold tracking-tight">
              RelayAI<span className="ml-0.5 text-accent">®</span>
            </Link>
            <span className="text-[9px] font-semibold uppercase tracking-[0.2em] text-white/40">
              Customer support, connected
            </span>
          </div>

          {/* Main composition */}
          <div className="grid gap-9 border-t border-white/10 pt-8 md:grid-cols-[1.2fr_1fr] md:items-center lg:gap-16">
            <div>
              <p className="mb-4 text-[9px] font-semibold uppercase tracking-[0.2em] text-accent">
                The RelayAI experience
              </p>
              <h2 className="font-display text-[clamp(2.5rem,5.2vw,5.2rem)] font-medium leading-[0.9] tracking-[-0.075em]">
                Good support.
                <br />
                <span className="text-accent">Better connections.</span>
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <p className="mb-4 text-[9px] font-semibold uppercase tracking-[0.16em] text-accent">
                  01 / Explore
                </p>
                <nav aria-label="Explore" className="flex flex-col items-start gap-2.5">
                  <a href="#about" className="text-xs text-white/60 transition-colors hover:text-white">About</a>
                  <a href="#capabilities" className="text-xs text-white/60 transition-colors hover:text-white">Capabilities</a>
                  <a href="#workflow" className="text-xs text-white/60 transition-colors hover:text-white">Workflow</a>
                  <Link href="/demo" className="text-xs text-white/60 transition-colors hover:text-accent">Demo ↗</Link>
                </nav>
              </div>

              <div>
                <p className="mb-4 text-[9px] font-semibold uppercase tracking-[0.16em] text-accent">
                  02 / Account
                </p>
                <nav aria-label="Account" className="flex flex-col items-start gap-2.5">
                  <Link href="/login" className="text-xs text-white/60 transition-colors hover:text-white">Sign in</Link>
                  <Link href="/register" className="text-xs text-white/60 transition-colors hover:text-white">Register</Link>
                </nav>
              </div>

              <div>
                <p className="mb-4 text-[9px] font-semibold uppercase tracking-[0.16em] text-accent">
                  03 / Contact
                </p>
                <nav aria-label="Contact" className="flex flex-col items-start gap-2.5">
                  <a href="https://github.com/Insaf-Finser" target="_blank" rel="noopener noreferrer" className="text-xs text-white/60 transition-colors hover:text-white">GitHub ↗</a>
                  <a href="https://www.linkedin.com/in/insaf-finser/" target="_blank" rel="noopener noreferrer" className="text-xs text-white/60 transition-colors hover:text-white">LinkedIn ↗</a>
                </nav>
              </div>
            </div>
          </div>

          {/* Bottom signature */}
          <div className="flex flex-col gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-[9px] uppercase tracking-[0.14em] text-white/35">
              © 2026 RelayAI. All rights reserved.
            </span>
            <a
              href="https://www.linkedin.com/in/insaf-finser/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] text-white/50 transition-colors hover:text-accent"
            >
              An independent project by <span className="font-semibold text-white">Insaf Finser ↗</span>
            </a>
          </div>
        </div>
      </footer>

    </main>
  );
}
