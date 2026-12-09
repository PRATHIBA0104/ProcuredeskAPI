import type { Metadata } from "next";
import { NewNegotiationView } from "./NewNegotiationView";

export const metadata: Metadata = { title: "New negotiation" };
export const instant = false;

export default function Page() {
  return <NewNegotiationView />;
}
