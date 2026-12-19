import type { Metadata } from "next";
import { OverviewView } from "@/components/website/OverviewView";

export const metadata: Metadata = { title: "Website" };
export const instant = false;

export default function Page() {
  return <OverviewView />;
}
