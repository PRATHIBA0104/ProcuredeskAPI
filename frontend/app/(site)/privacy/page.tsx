import type { Metadata } from "next";
import { LegalView } from "@/components/site/views";

export const metadata: Metadata = { title: "Privacy Policy" };
export const instant = false;

export default function Page() {
  return <LegalView pageKey="privacy" />;
}
