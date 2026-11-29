import type { Metadata } from "next";
import DemoShowcase from "./components/DemoShowcase";

export const metadata: Metadata = {
  title: "Product showcase",
  description:
    "Follow one fictional support request through RelayAI as the customer, the agent, the admin and the knowledge base.",
};

export default function DemoPage() {
  return <DemoShowcase />;
}
