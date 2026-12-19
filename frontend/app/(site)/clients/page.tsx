import type { Metadata } from "next";
import { ClientsView } from "@/components/site/views";

export const metadata: Metadata = { title: "Our clients and partners" };
export const instant = false;

export default function Page() {
  return <ClientsView />;
}
