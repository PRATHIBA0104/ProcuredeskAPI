import type { Metadata } from "next";
import { MediaView } from "@/components/website/MediaView";

export const metadata: Metadata = { title: "Pictures" };
export const instant = false;

export default function Page() {
  return <MediaView />;
}
