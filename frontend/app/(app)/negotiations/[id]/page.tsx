import type { Metadata } from "next";
import { NegotiationDetailView } from "./NegotiationDetailView";

export const metadata: Metadata = { title: "Negotiation" };
export const instant = false;

export default async function Page({ params }: PageProps<"/negotiations/[id]">) {
  const { id } = await params;
  return <NegotiationDetailView id={id} />;
}
