import type { Metadata } from "next";
import { SpendView } from "./SpendView";

export const metadata: Metadata = { title: "Spend analysis" };
export const instant = false;

export default function Page() {
  return <SpendView />;
}
