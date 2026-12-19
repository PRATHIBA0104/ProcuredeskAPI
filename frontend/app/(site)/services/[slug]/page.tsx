import type { Metadata } from "next";
import { ServiceDetailView } from "@/components/site/views";

export const metadata: Metadata = { title: "Service" };
export const instant = false;

export default async function Page({ params }: PageProps<"/services/[slug]">) {
  const { slug } = await params;
  return <ServiceDetailView slug={slug} />;
}
