import type { Metadata } from "next";
import { AnalyticsView } from "@/components/website/AnalyticsView";

export const metadata: Metadata = { title: "Website reports" };
export const instant = false;

export default function Page() {
  return <AnalyticsView />;
}
