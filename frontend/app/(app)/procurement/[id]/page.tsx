import type { Metadata } from "next";
import { RequestDetailView } from "./RequestDetailView";

export const metadata: Metadata = { title: "Request" };
export const instant = false;

export default async function Page({ params }: PageProps<"/procurement/[id]">) {
  const { id } = await params;
  return <RequestDetailView id={id} />;
}
