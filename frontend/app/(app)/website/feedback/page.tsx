import type { Metadata } from "next";
import { FeedbackView } from "@/components/website/FeedbackView";

export const metadata: Metadata = { title: "Customer feedback" };
export const instant = false;

export default function Page() {
  return <FeedbackView />;
}
