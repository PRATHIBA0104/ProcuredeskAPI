import type { Metadata } from "next";
import { EnquiriesView } from "@/components/website/Inboxes";

export const metadata: Metadata = { title: "Enquiries" };
export const instant = false;

export default function Page() {
  return <EnquiriesView />;
}
