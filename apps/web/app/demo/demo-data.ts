/*
  Northstar Support: the fictional example used across the /demo showcase.
  Everything here is sample content. Nothing is sent to a backend.
*/

export type StageId = "customer" | "agent" | "admin" | "knowledge";

export const CONTACT = {
  // Taken from the links already on the RelayAI homepage.
  linkedin: "https://www.linkedin.com/in/insaf-finser/",
  github: "https://github.com/Insaf-Finser",
  // No email address exists in the repository. Add a confirmed one to show it.
  email: null as string | null,
};

export const STAGES: {
  id: StageId;
  number: number;
  label: string;
  title: string;
  person: string;
  intro: string;
}[] = [
  {
    id: "customer",
    number: 1,
    label: "Customer",
    title: "The customer sends a request",
    person: "Maya Chen",
    intro:
      "Customers describe a problem with a subject and a description, then follow the conversation and its status until an agent replies.",
  },
  {
    id: "agent",
    number: 2,
    label: "Agent",
    title: "The agent claims and answers it",
    person: "Sam",
    intro:
      "Agents take requests from a shared queue. AI can summarize the conversation and draft a reply, and the agent reviews and sends it.",
  },
  {
    id: "admin",
    number: 3,
    label: "Admin",
    title: "The admin oversees the team",
    person: "Priya",
    intro:
      "Admins see every conversation, open any of them, assign unassigned requests to an agent and change a conversation\u2019s status.",
  },
  {
    id: "knowledge",
    number: 4,
    label: "Knowledge Base",
    title: "The knowledge base backs the answer",
    person: "Sam and Priya",
    intro:
      "Agents and admins upload support documents, search them by meaning and ask questions that are answered with sources.",
  },
];

export const SCENARIO = {
  company: "Northstar Support",
  order: "NS-2048",
  subject: "My order hasn\u2019t arrived",
  description:
    "I ordered NS-2048 twelve days ago and tracking still shows it in transit. Can you tell me where it is?",
  agentReply:
    "Hi Maya, I\u2019m sorry about the delay with NS-2048. I\u2019ve started a carrier trace and will update you within one business day.",
  summary:
    "Maya Chen ordered NS-2048 twelve days ago. Tracking still shows it in transit. She wants to know where it is.",
};

export const SUGGESTIONS = [
  { id: "direct", label: "Direct", text: SCENARIO.agentReply },
  {
    id: "clarifying",
    label: "Clarifying",
    text: "Hi Maya, could you confirm the delivery address on NS-2048? I\u2019ll check it against the carrier\u2019s record before I update you.",
  },
  {
    id: "empathetic",
    label: "Empathetic",
    text: "Hi Maya, I understand how frustrating it is to wait this long. I\u2019m looking into NS-2048 now and will come back to you with an update.",
  },
];

export type Status = "OPEN" | "IN_PROGRESS" | "RESOLVED";

export const STATUS_LABEL: Record<Status, string> = {
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  RESOLVED: "Resolved",
};

export const KB_DOCS = [
  {
    id: "delivery",
    title: "Delivery times and delays",
    file: "northstar-delivery-times.pdf",
    passage:
      "Orders usually arrive within 5 to 7 days. If an order has not arrived after 10 days, support opens a carrier trace and updates the customer.",
    match: "Strong match",
    strength: 92,
  },
  {
    id: "trace",
    title: "Carrier trace procedure",
    file: "carrier-trace-procedure.txt",
    passage:
      "Open a trace with the carrier using the order number. Share the result with the customer within one business day.",
    match: "Related",
    strength: 64,
  },
  {
    id: "refunds",
    title: "Refunds and replacements",
    file: "refunds-and-replacements.pdf",
    passage:
      "If a trace shows the parcel is lost, offer a replacement or a refund. Ask the customer which they prefer.",
    match: "Related",
    strength: 41,
  },
];

export const KB_ANSWER =
  "Once an order is more than 10 days old, open a carrier trace and update the customer within one business day. If the trace shows the parcel is lost, offer a replacement or a refund.";

export const ADMIN_ROWS: {
  id: string;
  name: string;
  subject: string;
  agent: string | null;
  status: Status;
}[] = [
  {
    id: "ns-2048",
    name: "Maya Chen",
    subject: SCENARIO.subject,
    agent: "Sam",
    status: "IN_PROGRESS",
  },
  {
    id: "jordan",
    name: "Jordan Davis",
    subject: "Thanks for your help!",
    agent: "Sam",
    status: "RESOLVED",
  },
  {
    id: "alex",
    name: "Alex Lee",
    subject: "About my recent order",
    agent: null,
    status: "OPEN",
  },
];
