import type { Metadata } from "next";
import { ProcurementView } from "./ProcurementView";

export const metadata: Metadata = { title: "Procurement" };
export const instant = false;

export default function Page() {
  return <ProcurementView />;
}
