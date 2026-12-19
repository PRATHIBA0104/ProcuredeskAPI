import type { Metadata } from "next";
import { CareersView } from "@/components/site/views";

export const metadata: Metadata = { title: "Careers" };
export const instant = false;

export default function Page() {
  return <CareersView />;
}
