import type { Metadata } from "next";
import { LegalView } from "@/components/site/views";

export const metadata: Metadata = { title: "Terms of Service" };
export const instant = false;

export default function Page() {
  return <LegalView pageKey="terms" />;
}
