import type { Metadata } from "next";
import { FaqsView } from "@/components/site/views";

export const metadata: Metadata = { title: "Frequently asked questions" };
export const instant = false;

export default function Page() {
  return <FaqsView />;
}
