import type { Metadata } from "next";
import { BlogView } from "@/components/site/views";

export const metadata: Metadata = { title: "Blog and insights" };
export const instant = false;

export default function Page() {
  return <BlogView />;
}
