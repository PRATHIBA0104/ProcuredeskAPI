import type { Metadata } from "next";
import { NewRequestView } from "./NewRequestView";

export const metadata: Metadata = { title: "New purchase request" };
export const instant = false;

export default function Page() {
  return <NewRequestView />;
}
