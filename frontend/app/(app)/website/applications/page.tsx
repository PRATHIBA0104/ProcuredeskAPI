import type { Metadata } from "next";
import { ApplicationsView } from "@/components/website/Inboxes";

export const metadata: Metadata = { title: "Job applications" };
export const instant = false;

export default function Page() {
  return <ApplicationsView />;
}
