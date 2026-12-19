import type { Metadata } from "next";
import { AboutView } from "@/components/site/views";

export const metadata: Metadata = { title: "About us" };
export const instant = false;

export default function Page() {
  return <AboutView />;
}
