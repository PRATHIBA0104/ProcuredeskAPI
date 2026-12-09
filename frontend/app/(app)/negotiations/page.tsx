import type { Metadata } from "next";
import { NegotiationsView } from "./NegotiationsView";

export const metadata: Metadata = { title: "Negotiations" };
export const instant = false;

export default function Page() {
  return <NegotiationsView />;
}
