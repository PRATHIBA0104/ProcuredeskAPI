import type { Metadata } from "next";
import { ContactView } from "@/components/site/views";

export const metadata: Metadata = { title: "Contact us" };
export const instant = false;

export default function Page() {
  return <ContactView />;
}
