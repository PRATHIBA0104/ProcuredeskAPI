import type { Metadata } from "next";
import { TeamView } from "./TeamView";

export const metadata: Metadata = { title: "Team" };
export const instant = false;

export default function Page() {
  return <TeamView />;
}
