import type { Metadata } from "next";
import { JobDetailView } from "@/components/site/views";

export const metadata: Metadata = { title: "Job opening" };
export const instant = false;

export default async function Page({ params }: PageProps<"/careers/[id]">) {
  const { id } = await params;
  return <JobDetailView id={id} />;
}
