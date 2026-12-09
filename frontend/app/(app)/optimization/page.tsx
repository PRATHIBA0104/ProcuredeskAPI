import type { Metadata } from "next";
import { OptimizationView } from "./OptimizationView";

export const metadata: Metadata = { title: "Savings ideas" };
export const instant = false;

export default function Page() {
  return <OptimizationView />;
}
