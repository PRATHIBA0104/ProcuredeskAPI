import type { Metadata } from "next";
import { ServicesView } from "@/components/site/views";

export const metadata: Metadata = { title: "Services" };
export const instant = false;

export default function Page() {
  return <ServicesView />;
}
